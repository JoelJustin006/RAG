import re

def chunk_text(text, max_words=600, overlap_words=100):
    """
    Splits text into chunks based on sentences/paragraphs, respecting max_words and overlap_words.
    """
    if not text.strip():
        return []

    # Split text into paragraphs, then into sentences
    paragraphs = text.split('\n\n')
    sentences = []
    for p in paragraphs:
        # Regex to split on sentence endings (. ! ?) while keeping the delimiter
        p_sentences = re.split(r'(?<=[.!?]) +', p.strip())
        for s in p_sentences:
            if s.strip():
                sentences.append(s.strip())

    chunks = []
    current_chunk = []
    current_word_count = 0

    for sentence in sentences:
        sentence_words = len(sentence.split())
        
        # If adding this sentence exceeds the limit, save the current chunk and start a new one with overlap
        if current_word_count + sentence_words > max_words and current_chunk:
            chunks.append(" ".join(current_chunk))
            
            # Create overlap by keeping the last few sentences that fit in overlap_words
            overlap_chunk = []
            overlap_count = 0
            for prev_sentence in reversed(current_chunk):
                prev_words = len(prev_sentence.split())
                if overlap_count + prev_words <= overlap_words:
                    overlap_chunk.insert(0, prev_sentence)
                    overlap_count += prev_words
                else:
                    break
            
            current_chunk = overlap_chunk
            current_word_count = overlap_count

        current_chunk.append(sentence)
        current_word_count += sentence_words

    # Append the final chunk
    if current_chunk:
        chunks.append(" ".join(current_chunk))

    return chunks