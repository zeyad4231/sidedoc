"""Demo accounts and sample documents, so sharing can be tried straight away."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Document, Share, User

DEMO_USERS = [
    ("alice@sidedoc.demo", "Alice Morgan"),
    ("bob@sidedoc.demo", "Bob Tanaka"),
    ("carol@sidedoc.demo", "Carol Reyes"),
]

LAUNCH_PLAN = """<h1>Q1 launch plan</h1>
<p>We ship the <strong>new onboarding flow</strong> to every customer in Q1. \
This page tracks scope, owners and open questions.</p>
<h2>Scope</h2>
<ul><li><p>Three-step setup with sample data</p></li>
<li><p>Invite teammates <em>during</em> setup, not after</p></li>
<li><p>Email reminders for unfinished setups</p></li></ul>
<h2>Timeline</h2>
<ol><li><p>Design review</p></li><li><p>Internal beta</p></li><li><p>Full rollout</p></li></ol>
<blockquote><p>Open question: do existing customers see the new flow?</p></blockquote>"""

INTERVIEW_GUIDE = """<h1>Interview guide</h1>
<p>Use the same questions for every candidate so notes can be compared.</p>
<h2>Before the call</h2>
<ul><li><p>Read the CV and the work sample</p></li>
<li><p>Pick <u>two</u> projects to go deep on</p></li></ul>"""


def seed(db: Session) -> None:
    """Runs on every start, but only fills an empty database."""
    if db.scalar(select(User.id).limit(1)):
        return
    users = [User(email=email, name=name) for email, name in DEMO_USERS]
    db.add_all(users)
    db.flush()
    alice, bob, _carol = users
    plan = Document(
        title="Q1 launch plan", content=LAUNCH_PLAN, owner_id=alice.id, updated_by_id=alice.id
    )
    guide = Document(
        title="Interview guide", content=INTERVIEW_GUIDE, owner_id=bob.id, updated_by_id=bob.id
    )
    plan.shares.append(Share(user_id=bob.id, role="editor"))
    guide.shares.append(Share(user_id=alice.id, role="viewer"))
    db.add_all([plan, guide])
    db.commit()
