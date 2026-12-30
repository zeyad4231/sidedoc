import io

import pytest
from docx import Document as Docx

from app.content import MAX_UPLOAD_BYTES


def upload(client, name, data):
    return client.post("/api/documents/import", files={"file": (name, data)})


def test_markdown_becomes_an_editable_document(alice):
    source = b"# Notes\n\nSome **bold** text\n\n- a\n  - nested\n\n#### Deep\n\n<script>x</script>"
    response = upload(alice, "Team notes.md", source)
    assert response.status_code == 201
    document = response.json()["document"]
    assert (document["title"], document["role"]) == ("Team notes", "owner")
    for part in ("<h1>Notes</h1>", "<strong>bold</strong>", "<h3>Deep</h3>"):
        assert part in document["content"]
    assert document["content"].count("<ul>") == 2
    assert "<script" not in document["content"]


def test_word_formatting_is_kept(alice):
    word = Docx()
    word.add_heading("Report", 1)
    paragraph = word.add_paragraph()
    paragraph.add_run("bold").bold = True
    paragraph.add_run("under").underline = True
    word.add_paragraph("item", style="List Bullet")
    word.add_table(1, 1).cell(0, 0).text = "cell"
    buffer = io.BytesIO()
    word.save(buffer)

    body = upload(alice, "report.DOCX", buffer.getvalue()).json()
    content = body["document"]["content"]
    for part in ("<h1>Report</h1>", "<strong>bold</strong>", "<u>under</u>", "<li>item</li>"):
        assert part in content
    assert "cell" in content and "Tables" in body["warnings"][0]


def test_text_keeps_paragraphs_and_shows_markup_literally(alice):
    body = upload(alice, "a.txt", "one\r\ntwo\r\n\r\n<b>3</b> رسمة".encode()).json()
    assert body["document"]["content"] == "<p>one<br>two</p><p>&lt;b&gt;3&lt;/b&gt; رسمة</p>"


@pytest.mark.parametrize(
    ("name", "data", "message"),
    [
        ("photo.png", b"x", "isn't supported"),
        ("empty.txt", b"  \n", "no text"),
        ("fake.docx", b"not a zip", "couldn't be read"),
        ("binary.txt", b"a\x00b", "readable as text"),
        ("big.txt", b"a" * (MAX_UPLOAD_BYTES + 1), "larger than 2 MB"),
    ],
)
def test_bad_files_get_a_clear_message(alice, name, data, message):
    before = len(alice.get("/api/documents").json()["owned"])
    response = upload(alice, name, data)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert len(alice.get("/api/documents").json()["owned"]) == before
