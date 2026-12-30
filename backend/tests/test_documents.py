def url(doc):
    return f"/api/documents/{doc['id']}"


def share(client, doc, role, email="bob@sidedoc.demo"):
    return client.put(url(doc) + "/shares", json={"email": email, "role": role})


def save(client, doc, base_version, **changes):
    return client.patch(url(doc), json={"base_version": base_version, **changes})


def test_formatting_and_title_survive_save_and_reopen(alice, doc):
    html = (
        "<h1>Title</h1><p><strong>b</strong> <em>i</em> <u>u</u></p>"
        "<ul><li><p>one</p></li></ul><ol><li><p>two</p></li></ol>"
    )
    assert save(alice, doc, 1, title="Renamed", content=html).status_code == 200
    reopened = alice.get(url(doc)).json()
    assert (reopened["title"], reopened["content"], reopened["version"]) == ("Renamed", html, 2)


def test_blank_title_falls_back(alice, doc):
    assert save(alice, doc, 1, title="   ").json()["title"] == "Untitled document"


def test_scripts_are_stripped_on_save(alice, doc):
    dirty = '<p onclick="x()">hi<script>alert(1)</script><a href="javascript:x()">l</a></p>'
    content = save(alice, doc, 1, content=dirty).json()["content"]
    assert "script" not in content and "onclick" not in content and "hi" in content


def test_signed_out_requests_are_refused(sign_in, doc):
    stranger = sign_in(None)
    assert stranger.get("/api/documents").status_code == 401
    assert stranger.get(url(doc)).status_code == 401


def test_sharing_lifecycle(alice, bob, doc):
    # No access: the document looks like it doesn't exist.
    assert bob.get(url(doc)).status_code == 404

    # Viewer: can read, can't write.
    assert share(alice, doc, "viewer").status_code == 200
    assert bob.get(url(doc)).json()["role"] == "viewer"
    assert save(bob, doc, 1, content="<p>x</p>").status_code == 403

    # Editor: can write, can't share or delete.
    share(alice, doc, "editor")
    assert save(bob, doc, 1, content="<p>x</p>").status_code == 200
    assert share(bob, doc, "editor", "carol@sidedoc.demo").status_code == 403
    assert bob.delete(url(doc)).status_code == 403

    # Changing the role didn't add Bob twice. Removing him ends access at once.
    assert len(alice.get(url(doc)).json()["shares"]) == 1
    assert alice.delete(f"{url(doc)}/shares/{bob.user['id']}").status_code == 200
    assert bob.get(url(doc)).status_code == 404
    assert save(bob, doc, 2, content="<p>y</p>").status_code == 404


def test_owned_and_shared_lists_are_separate(alice, bob, doc):
    share(alice, doc, "viewer")

    def ids(client, group):
        return [d["id"] for d in client.get("/api/documents").json()[group]]

    assert doc["id"] in ids(alice, "owned") and doc["id"] not in ids(alice, "shared")
    assert doc["id"] in ids(bob, "shared") and doc["id"] not in ids(bob, "owned")


def test_share_validation(alice, doc):
    assert share(alice, doc, "viewer", "nobody@example.com").status_code == 404
    assert share(alice, doc, "viewer", "alice@sidedoc.demo").status_code == 422
    assert share(alice, doc, "owner").status_code == 422
    assert share(alice, doc, "viewer", "  BOB@sidedoc.demo ").status_code == 200


def test_stale_save_is_rejected_and_nothing_is_lost(alice, bob, doc):
    share(alice, doc, "editor")
    assert save(bob, doc, 1, content="<p>from Bob</p>").status_code == 200
    stale = save(alice, doc, 1, content="<p>from Alice</p>")
    assert stale.status_code == 409
    assert "Bob" in stale.json()["detail"]
    assert alice.get(url(doc)).json()["content"] == "<p>from Bob</p>"


def test_repeating_a_save_that_already_went_through_is_not_a_conflict(alice, doc):
    assert save(alice, doc, 1, content="<p>new</p>").json()["version"] == 2
    retry = save(alice, doc, 1, content="<p>new</p>")
    assert (retry.status_code, retry.json()["version"]) == (200, 2)


def test_owner_can_delete_a_shared_document(alice, bob, doc):
    share(alice, doc, "viewer")
    assert alice.delete(url(doc)).status_code == 204
    assert bob.get(url(doc)).status_code == 404
