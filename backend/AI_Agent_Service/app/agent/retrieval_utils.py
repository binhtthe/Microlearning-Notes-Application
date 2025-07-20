import re

# ✅ Hàm trích keywords đơn giản từ user query
def extract_keywords(text: str, min_len: int = 3):
    """
    Trích xuất các từ khóa đơn giản từ câu hỏi của user
    """
    text = text.lower()
    keywords = re.findall(r'\b\w{' + str(min_len) + r',}\b', text)
    return set(keywords)


# ✅ Hàm lọc thông minh các note liên quan
def smart_filter_results(internal_results, user_input: str, max_delta: float = 0.10):
    """
    Lọc ra các note có liên quan bằng score filtering + keyword overlap filtering
    """
    if not internal_results:
        return []

    # Luôn lấy top-1 để làm chuẩn
    top_note = internal_results[0]
    top_score = top_note['score']

    # Trích keyword từ câu hỏi
    user_keywords = extract_keywords(user_input)

    # Áp dụng 2 lớp lọc kết hợp
    relevant_notes = []
    for item in internal_results:
        score = item['score']
        note_content = item['note']['Content'].lower()

        # Điều kiện 1: gần top-1 về mặt score
        if (top_score - score <= max_delta):
            # Điều kiện 2: có ít nhất 1 keyword trùng với query
            if any(kw in note_content for kw in user_keywords):
                relevant_notes.append(item)

    # Nếu lọc quá khắt khe mà mất hết dữ liệu thì fallback nhẹ lại:
    if not relevant_notes:
        # fallback: vẫn lấy lại top-1 ít nhất
        relevant_notes = [top_note]

    return relevant_notes
