"""Turns untrusted input (editor HTML, uploaded files) into safe document HTML.

Documents are stored as the small HTML subset the editor can produce. One
allow-list is applied to every write, so a shared document can't carry a script
into someone else's browser.
"""

import io
import re
import zipfile
from html import escape
from pathlib import PurePath

import mammoth
import nh3
from markdown_it import MarkdownIt

from .config import MAX_CONTENT_CHARS, MAX_TITLE_CHARS, MAX_UPLOAD_BYTES

SUPPORTED = (".txt", ".md", ".docx")
MAX_UNZIPPED_BYTES = 30 * 1024 * 1024
ALLOWED_TAGS = {
    "p", "br", "h1", "h2", "h3", "strong", "em", "u", "s", "a",
    "ul", "ol", "li", "blockquote", "code", "pre", "hr",
}  # fmt: skip


class ImportFailed(ValueError):
    """The message is shown to the user."""


def sanitise(html: str) -> str:
    # The editor has three heading levels, so deeper ones become level 3.
    html = re.sub(r"<(/?)h[4-6]\b", r"<\1h3", html, flags=re.IGNORECASE)
    return nh3.clean(
        html,
        tags=ALLOWED_TAGS,
        attributes={"a": {"href", "target"}, "ol": {"start"}},
        url_schemes={"http", "https", "mailto"},
    )


def import_file(filename: str, data: bytes) -> tuple[str, str, list[str]]:
    """Return (title, html, warnings) for an uploaded file."""
    path = PurePath(filename.replace("\\", "/"))
    suffix = path.suffix.lower()
    if suffix not in SUPPORTED:
        raise ImportFailed("That file type isn't supported. Use a .txt, .md or .docx file.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise ImportFailed("That file is larger than 2 MB.")

    warnings: list[str] = []
    if suffix == ".docx":
        html, warnings = _docx_to_html(data)
    elif suffix == ".md":
        html = (
            MarkdownIt("commonmark", {"html": False}).enable("strikethrough").render(_decode(data))
        )
    else:
        html = _text_to_html(_decode(data))

    html = sanitise(html)
    if not nh3.clean(html, tags=set()).strip():
        raise ImportFailed("There's no text in that file.")
    if len(html) > MAX_CONTENT_CHARS:
        raise ImportFailed("That file has too much text for one document.")
    return path.stem.strip()[:MAX_TITLE_CHARS], html, warnings


def _decode(data: bytes) -> str:
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        encodings = ["utf-16"]
    else:
        encodings = ["utf-8-sig", "cp1252"]
    for encoding in encodings:
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise ImportFailed("That file isn't readable as text.")
    if "\x00" in text:
        raise ImportFailed("That file isn't readable as text.")
    return text


def _text_to_html(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").strip("\n")
    paragraphs = re.split(r"\n[ \t]*\n+", text)
    return "".join(f"<p>{escape(p).replace(chr(10), '<br>')}</p>" for p in paragraphs)


def _docx_to_html(data: bytes) -> tuple[str, list[str]]:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            # A small .docx can unpack to gigabytes, so check before parsing.
            if sum(item.file_size for item in archive.infolist()) > MAX_UNZIPPED_BYTES:
                raise ImportFailed("That Word file is too large once unpacked.")
        images = 0

        def drop_image(_image):
            nonlocal images
            images += 1
            return {}

        result = mammoth.convert_to_html(
            io.BytesIO(data),
            style_map="u => u\nstrike => s",
            convert_image=mammoth.images.img_element(drop_image),
        )
    except ImportFailed:
        raise
    except Exception as error:  # mammoth raises many types on malformed files
        raise ImportFailed("That file couldn't be read as a Word document.") from error

    warnings = []
    if images:
        warnings.append("Images were left out.")
    if "<table" in result.value:
        warnings.append("Tables were turned into plain paragraphs.")
    return result.value, warnings
