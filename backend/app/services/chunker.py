import re

_HEADING_RE = re.compile(
    r'^(?:'
    r'#{1,6}\s+\S+'
    r'|(?:module|chapter|unit|part|section|topic)\s*[\divxlcdm]+[\s:\.\-]*.*'
    r'|\d+(?:\.\d+){0,3}\s+[A-Z][^\n]{2,80}'
    r'|[A-Z][A-Z0-9\s\-\:&,/]{3,70}'
    r')$',
    re.IGNORECASE,
)


def _is_heading(block):
    line = block.strip()
    if not line or '\n' in line or len(line) > 90:
        return False
    if line.endswith('.') and not re.match(r'^\d+(?:\.\d+)*\s+', line):
        return False
    if re.match(r'^(?:module|chapter|unit|part|section)\s*[\divxlcdm]+', line, re.IGNORECASE):
        return True
    if re.match(r'^#{1,6}\s+\S+', line):
        return True
    if re.match(r'^\d+(?:\.\d+){1,3}\s+[A-Z]', line):
        return True
    if line.isupper() and len(line.split()) <= 10 and any(c.isalpha() for c in line):
        return True
    return False


def _split_long_block(block, max_words):
    """Split an oversized paragraph/list into smaller sentence/line groups."""
    lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
    if len(lines) > 1 and all(len(ln.split()) <= max_words for ln in lines):
        return lines

    sentences = re.split(r'(?<=[.!?])\s+', block.strip())
    out = []
    buf = []
    buf_words = 0
    for s in sentences:
        w = len(s.split())
        if buf and buf_words + w > max_words:
            out.append(" ".join(buf))
            buf = [s]
            buf_words = w
        else:
            buf.append(s)
            buf_words += w
    if buf:
        out.append(" ".join(buf))
    return out


def chunk_text(text, max_words=600, overlap_words=100):
    """
    Splits text into semantically coherent chunks respecting module/chapter/section
    headings, paragraph boundaries, lists, and definitions while preserving structure.
    """
    if not text or not text.strip():
        return []

    raw_blocks = [b.strip() for b in re.split(r'\n{2,}', text.strip()) if b.strip()]
    units = []
    for block in raw_blocks:
        if len(block.split()) > max_words:
            units.extend(_split_long_block(block, max_words))
        else:
            units.append(block)

    chunks = []
    current_units = []
    current_words = 0
    active_heading = None

    for unit in units:
        unit_words = len(unit.split())
        is_head = _is_heading(unit)

        # Start a new chunk cleanly at a major heading if current chunk already has substantial content
        if is_head and current_units and current_words >= max(80, int(max_words * 0.35)):
            chunks.append("\n\n".join(current_units))
            current_units = [unit]
            current_words = unit_words
            active_heading = unit
            continue

        if is_head:
            active_heading = unit

        if current_units and current_words + unit_words > max_words:
            chunks.append("\n\n".join(current_units))

            overlap_units = []
            overlap_count = 0
            for prev in reversed(current_units):
                pw = len(prev.split())
                if overlap_count + pw <= overlap_words:
                    overlap_units.insert(0, prev)
                    overlap_count += pw
                else:
                    break

            # Preserve active section heading on continuation chunk if not already in overlap
            if active_heading and (not overlap_units or overlap_units[0] != active_heading):
                current_units = [active_heading] + overlap_units
                current_words = len(active_heading.split()) + overlap_count
            else:
                current_units = overlap_units
                current_words = overlap_count

        current_units.append(unit)
        current_words += unit_words

    if current_units:
        chunks.append("\n\n".join(current_units))

    return chunks
