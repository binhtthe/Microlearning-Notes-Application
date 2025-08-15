// locales/vi.ts
import { Translations } from "../types/language";

export const vi: Translations = {
  // Navigation & Layout
  "nav.home": "Trang Chủ",
  "nav.dashboard": "Bảng Điều Khiển",
  "nav.notes": "Ghi Chú",
  "nav.allNotes": "Tất Cả Ghi Chú",
  "nav.pricing": "Bảng Giá",
  "nav.recycleBin": "Thùng Rác",
  "nav.allAtoms": "Tất Cả Atoms",
  "nav.archive": "Lưu Trữ",
  "nav.mindmaps": "Sơ Đồ Tư Duy",
  "nav.recallStudio": "Studio Ghi Nhớ",
  "nav.chatAI": "Chat AI",
  "nav.reviewQueue": "Hàng Đợi Ôn Tập",
  "nav.progress": "Tiến Độ",
  "nav.favorites": "Yêu Thích",
  "nav.settings": "Cài Đặt",
  "nav.logout": "Đăng Xuất",
  "nav.addNew": "Thêm mới",
  "nav.notifications": "Thông Báo",

  // App Info
  "app.title": "MicroNotes",
  "app.subtitle": "Ứng dụng học tập vi mô",
  "app.description":
    "Chuyển đổi kiến thức của bạn thành những hiểu biết nguyên tử với AI và sơ đồ tư duy",

  // User Interface
  "ui.newNote": "Ghi Chú Mới",
  "ui.search": "Tìm kiếm atoms, ghi chú, hoặc khái niệm...",
  "ui.workspace": "Không Gian Làm Việc",
  "ui.private": "Riêng Tư",
  "ui.proPlan": "Gói Pro",
  "ui.expandSidebar": "Mở rộng sidebar",
  "ui.collapseSidebar": "Thu gọn sidebar",

  // Language Settings
  "language.settings": "Cài Đặt Ngôn Ngữ",
  "language.description": "Cấu hình ngôn ngữ và tùy chọn khu vực của bạn",
  "language.display": "Ngôn Ngữ Hiển Thị",
  "language.english": "Tiếng Anh",
  "language.vietnamese": "Tiếng Việt",
  "language.japanese": "Tiếng Nhật",
  "language.korean": "Tiếng Hàn",
  "language.chinese.simplified": "Tiếng Trung (Giản thể)",
  "language.chinese.traditional": "Tiếng Trung (Phồn thể)",

  // Common Buttons
  "button.cancel": "Hủy",
  "button.save": "Lưu Thay Đổi",
  "button.create": "Tạo",
  "button.edit": "Chỉnh Sửa",
  "button.delete": "Xóa",
  "button.confirm": "Xác Nhận",
  "button.close": "Đóng",
  "button.back": "Quay Lại",
  "button.next": "Tiếp Theo",
  "button.submit": "Gửi",
  "button.reset": "Đặt Lại",

  // Messages
  "message.saved": "Cài đặt đã được lưu thành công!",
  "message.loading": "Đang tải...",
  "message.error": "Đã xảy ra lỗi",
  "message.success": "Thao tác hoàn thành thành công",
  "message.confirm.delete": "Bạn có chắc chắn muốn xóa mục này?",

  // Common Labels
  "label.name": "Tên",
  "label.email": "Email",
  "label.password": "Mật Khẩu",
  "label.description": "Mô Tả",
  "label.title": "Tiêu Đề",
  "label.date": "Ngày",
  "label.status": "Trạng Thái",
  "label.actions": "Hành Động",

  // Notes
  "notes.title": "Ghi Chú",
  "notes.create": "Tạo Ghi Chú",
  "notes.edit": "Chỉnh Sửa Ghi Chú",
  "notes.delete": "Xóa Ghi Chú",
  "notes.search": "Tìm kiếm ghi chú...",
  "notes.empty": "Không tìm thấy ghi chú nào",

  // Dashboard
  "dashboard.welcome": "Chào mừng trở lại", // 👈 CHỈ GIỮ 1 DÒNG
  "dashboard.goodMorning": "Chào buổi sáng",
  "dashboard.goodAfternoon": "Chào buổi chiều",
  "dashboard.goodEvening": "Chào buổi tối",
  "dashboard.stats": "Thống Kê",
  "dashboard.recent": "Hoạt Động Gần Đây",
  "dashboard.caughtUp": "Tuyệt vời! Bạn đã hoàn thành tất cả bài ôn tập.",
  "dashboard.loadingReviews": "Đang tải lịch ôn tập của bạn...",
  "dashboard.loadingError": "Gặp sự cố khi tải dữ liệu ôn tập của bạn.",
  "dashboard.knowledgeHealth": "Sức Khỏe Tri Thức",
  "dashboard.totalAtoms": "Tổng Số Atoms",
  "dashboard.reviewStreak": "Chuỗi Ôn Tập",
  "dashboard.weeklyProgress": "Tiến Độ Tuần",

  // Progress Counter Test
  "progressTest.title":
    "Kiểm Tra Thanh Tiến Độ Động - Bất Kỳ Số Lượng Atoms Nào",
  "progressTest.description":
    "Bài kiểm tra này chứng minh rằng component SegmentedProgressBar tự động thích ứng với bất kỳ số lượng atoms nào với hành vi phản hồi thông minh để ngăn chặn tràn:",
  "progressTest.normalMode":
    "1-15 atoms: Chế độ phân đoạn bình thường với các đoạn trực quan đầy đủ",
  "progressTest.condensedMode":
    "16-30 atoms: Chế độ thu gọn với các đoạn mỏng hơn và không có khoảng trống",
  "progressTest.ultraCondensedMode":
    "31-50 atoms: Chế độ siêu thu gọn với chiều rộng đoạn tối thiểu",
  "progressTest.summaryMode":
    "50+ atoms: Chế độ tóm tắt với thanh tiến độ và chỉ báo văn bản",
  "progressTest.scenario": "Kịch Bản",
  "progressTest.expected": "Kỳ Vọng",
  "progressTest.actual": "Thực Tế",
  "progressTest.currentIndex": "Chỉ Số Hiện Tại",
  "progressTest.totalAtoms": "Tổng Số Atoms",
  "progressTest.completed": "Đã Hoàn Thành",
  "progressTest.correct": "✅ Đúng",
  "progressTest.incorrect": "❌ Sai",
  "progressTest.responsiveModes": "Chế Độ Hiển Thị Phản Hồi",
  "progressTest.normalModeTitle": "Chế Độ Bình Thường (8 atoms)",
  "progressTest.condensedModeTitle": "Chế Độ Thu Gọn (20 atoms)",
  "progressTest.summaryModeTitle": "Chế Độ Tóm Tắt (60 atoms)",
  "progressTest.features": "Tính Năng Thanh Tiến Độ Động",
  "progressTest.flexibleCount":
    "Số Lượng Atoms Linh Hoạt: Hoạt động với bất kỳ số lượng atoms nào (1, 3, 8, 15, 50, v.v.)",
  "progressTest.dynamicSegments":
    "Phân Đoạn Động: Tạo chính xác số lượng phân đoạn trực quan bằng totalAtoms",
  "progressTest.responsiveWidth":
    "Chiều Rộng Phản Hồi: Chiều rộng mỗi đoạn = 100% / totalAtoms",
  "progressTest.currentPosition":
    "Vị Trí Hiện Tại: currentAtomIndex + 1 (đánh số từ 1)",
  "progressTest.displayFormat":
    'Định Dạng Hiển Thị: "vị trí hiện tại / tổng số atoms"',
  "progressTest.realTimeUpdates":
    "Cập Nhật Thời Gian Thực: Ngay lập tức khi chuyển sang atom tiếp theo (bỏ qua/thất bại/hoàn thành)",
  "progressTest.levelConsistency":
    "Tính Nhất Quán Cấp Độ: Giữ nguyên trong quá trình chuyển đổi cấp độ trong atom",
  "dashboard.days": "ngày",

  // Forms
  "form.required": "Trường này là bắt buộc",
  "form.invalid.email": "Vui lòng nhập địa chỉ email hợp lệ",
  "form.invalid.password": "Mật khẩu phải có ít nhất 8 ký tự",

  // Today's Review
  "todayReview.title": "Ôn Tập Hôm Nay",
  "todayReview.loadingAtoms": "Đang tải atoms...",
  "todayReview.unableToLoad": "Không thể tải atoms",
  "todayReview.noAtoms": "Không có atoms nào để ôn tập hôm nay",
  "todayReview.dailySession": "Phiên ôn tập hàng ngày của bạn sẽ chứa",
  "todayReview.priorityAtoms": "atoms ưu tiên",
  "todayReview.estimatedTime": "phút",
  "todayReview.viewAll": "Xem Tất Cả",
  "todayReview.loadingReviews": "Đang tải atoms ôn tập của bạn...",
  "todayReview.noAtomsTitle": "Không có atoms nào để ôn tập hôm nay",
  "todayReview.caughtUpMessage":
    "Tuyệt vời! Bạn đã hoàn thành tất cả bài ôn tập.",
  "todayReview.createNewNotes": "Tạo Ghi Chú Mới",
  "todayReview.overdue": "Quá Hạn",
  "todayReview.level": "Cấp Độ",
  "todayReview.noTags": "Không có thẻ",
  "todayReview.more": "Thêm",
  "todayReview.startSession": "Bắt Đầu Phiên Ôn Tập Hàng Ngày",
  "todayReview.continueSession": "Tiếp Tục Phiên Ôn Tập Hàng Ngày",
  "todayReview.atoms": "atoms",
  "todayReview.starting": "Đang Bắt Đầu...",
  "todayReview.resuming": "Đang Tiếp Tục...",

  // Quick Actions
  "quickActions.title": "Hành Động Nhanh",
  "quickActions.createNote": "Tạo Ghi Chú Mới",
  "quickActions.exploreGraph": "Khám Phá Đồ Thị Tri Thức",
  "quickActions.practiceRecall": "Luyện Tập Ghi Nhớ",
  "quickActions.viewAnalytics": "Xem Phân Tích",

  // Recent Notes
  "recentNotes.title": "Ghi Chú Gần Đây",
  "recentNotes.noNotes": "Không có ghi chú gần đây",
  "recentNotes.untitled": "Không có tiêu đề",
  "recentNotes.atoms": "atoms",
  "recentNotes.unknown": "Không rõ",

  // Learning Activity
  "learningActivity.title": "Hoạt Động Học Tập",
  "learningActivity.studySessions": "phiên học trong năm qua",
  "learningActivity.activitySettings": "Cài Đặt Hoạt Động",
  "learningActivity.trackingSessions":
    "Tìm hiểu cách chúng tôi theo dõi phiên học",
  "learningActivity.less": "Ít",
  "learningActivity.more": "Nhiều",
  "learningActivity.noSessions": "Không có phiên học nào trong ngày này",
  "learningActivity.oneSession": "1 phiên học trong ngày này",
  "learningActivity.multipleSessions": "phiên học trong ngày này",
  "learningActivity.mon": "T2",
  "learningActivity.wed": "T4",
  "learningActivity.fri": "T6",

  // Learning Insights
  "learningInsights.title": "Thông Tin Học Tập",
  "learningInsights.description":
    "Khuyến nghị được hỗ trợ bởi AI để tối ưu hóa việc học của bạn",
  "learningInsights.optimalStudyTime": "Thời Gian Học Tối Ưu",
  "learningInsights.peakPerformance":
    "Hiệu suất học tập đỉnh cao của bạn là từ 9-11 giờ sáng",
  "learningInsights.focusAreas": "Lĩnh Vực Tập Trung",
  "learningInsights.strengthenConnections":
    "Tăng cường kết nối trong các khái niệm Machine Learning",
  "learningInsights.knowledgeGaps": "Khoảng Trống Kiến Thức",
  "learningInsights.unconnectedAtoms":
    "3 atoms chưa kết nối được phát hiện trong đồ thị tri thức của bạn",

  // Change Password
  "changePassword.title": "Đổi Mật Khẩu",
  "changePassword.description": "Cập nhật mật khẩu tài khoản của bạn",
  "changePassword.currentPassword": "Mật Khẩu Hiện Tại",
  "changePassword.newPassword": "Mật Khẩu Mới",
  "changePassword.confirmPassword": "Xác Nhận Mật Khẩu Mới",
  "changePassword.enterCurrent": "Nhập mật khẩu hiện tại",
  "changePassword.enterNew": "Nhập mật khẩu mới",
  "changePassword.confirmNew": "Xác nhận mật khẩu mới",
  "changePassword.cancel": "Hủy",
  "changePassword.update": "Cập Nhật Mật Khẩu",
  "changePassword.updating": "Đang cập nhật...",
  "changePassword.showPassword": "Hiển thị mật khẩu",
  "changePassword.hidePassword": "Ẩn mật khẩu",
  "changePassword.required": "Mật khẩu là bắt buộc",
  "changePassword.minLength": "Mật khẩu phải có ít nhất 8 ký tự",
  "changePassword.lowercase": "Mật khẩu phải chứa ít nhất một chữ thường",
  "changePassword.uppercase": "Mật khẩu phải chứa ít nhất một chữ hoa",
  "changePassword.number": "Mật khẩu phải chứa ít nhất một chữ số",
  "changePassword.special": "Mật khẩu phải chứa ít nhất một ký tự đặc biệt",
  "changePassword.fillFields": "Vui lòng điền tất cả các trường",
  "changePassword.noMatch": "Mật khẩu mới không khớp",
  "changePassword.mustDiffer": "Mật khẩu mới phải khác với mật khẩu hiện tại",

  // Preferences
  "preferences.title": "Cài Đặt Tùy Chọn",
  "preferences.description": "Tùy chỉnh các tùy chọn ứng dụng của bạn",
  "preferences.appearance": "Giao Diện",
  "preferences.theme": "Chủ Đề",
  "preferences.themeDescription": "Chọn chủ đề bạn thích",
  "preferences.review": "Ôn Tập",
  "preferences.difficulty": "Độ Khó",
  "preferences.difficultyDescription": "Mức độ khó của bài ôn tập?",
  "preferences.mode": "Chế Độ",
  "preferences.modeDescription": "Chọn chế độ ôn tập của bạn",
  "preferences.notifications": "Thông Báo",
  "preferences.notification": "Thông Báo",
  "preferences.notificationDescription": "Tần suất thông báo cho bạn",
  "preferences.learningStyle": "Phong Cách Học Tập",
  "preferences.style": "Phong Cách",
  "preferences.styleDescription": "Phong cách học tập ưa thích của bạn",
  "preferences.autoSave": "Tự Động Lưu",
  "preferences.autoSaveDescription": "Tự động lưu các thay đổi",
  "preferences.loading": "Đang tải...",
  "preferences.light": "Sáng",
  "preferences.dark": "Tối",
  "preferences.auto": "Tự Động",
  "preferences.easy": "Dễ",
  "preferences.medium": "Trung Bình",
  "preferences.hard": "Khó",
  "preferences.spaced": "Khoảng Cách",
  "preferences.classic": "Cổ Điển",
  "preferences.daily": "Hàng Ngày",
  "preferences.none": "Không",
  "preferences.visual": "Hình Ảnh",
  "preferences.auditory": "Âm Thanh",
  "preferences.reading": "Đọc",
  "preferences.writing": "Viết",
  "preferences.kinesthetic": "Vận Động",

  // Settings Page
  "settings.title": "Cài Đặt",
  "settings.preference": "Tùy Chọn",
  "settings.changePassword": "Đổi Mật Khẩu",
  "settings.language": "Ngôn Ngữ",
  "settings.profile": "Hồ Sơ",

  // Delete Account
  "deleteAccount.button": "Xóa Tài Khoản",
  "deleteAccount.title": "Xóa Tài Khoản",
  "deleteAccount.confirmMessage":
    "Bạn có chắc chắn muốn xóa tài khoản của mình? Hành động này không thể hoàn tác và sẽ xóa vĩnh viễn tất cả dữ liệu của bạn.",
  "deleteAccount.deleting": "Đang xóa...",
  "deleteAccount.cancel": "Hủy",
  "deleteAccount.error": "Đã xảy ra lỗi khi xóa tài khoản",
  "deleteAccount.successTitle": "Xóa Tài Khoản Thành Công",
  "deleteAccount.successMessage":
    "Tài khoản của bạn đã được xóa vĩnh viễn. Bạn sẽ được chuyển hướng đến trang đăng nhập trong vài giây.",

  // User Profile Edit
  "profile.edit.title": "Chỉnh Sửa Hồ Sơ",
  "profile.edit.firstName": "Tên",
  "profile.edit.lastName": "Họ",
  "profile.edit.aboutMe": "Về Tôi",
  "profile.edit.aboutMeDescription": "Kể cho chúng tôi về bản thân bạn",
  "profile.edit.bioPlaceholder": "Viết gì đó về bản thân bạn...",
  "profile.edit.changeAvatar": "Thay Đổi Ảnh Đại Diện",
  "profile.edit.uploading": "Đang tải lên...",
  "profile.edit.cancel": "Hủy",
  "profile.edit.saveChanges": "Lưu Thay Đổi",
  "profile.edit.firstNameRequired": "Tên là bắt buộc",
  "profile.edit.lastNameRequired": "Họ là bắt buộc",
  "profile.edit.invalidImageFormat":
    "Vui lòng chọn file ảnh hợp lệ (JPEG, PNG, JPG)",
  "profile.edit.fileSizeError": "Kích thước file phải nhỏ hơn 5MB",
  "profile.edit.uploadError": "Không thể tải lên ảnh. Vui lòng thử lại.",
  "profile.edit.uploadGeneralError":
    "Đã xảy ra lỗi khi tải lên ảnh. Vui lòng thử lại.",

  // User Profile View
  "profile.view.loading": "Đang tải...",
  "profile.view.noProfile": "Không tìm thấy hồ sơ",
  "profile.view.email": "Email",
  "profile.view.bio": "Tiểu sử",
  "profile.view.noBio": "Chưa có tiểu sử",
  "profile.view.deleteAccount": "Xóa Tài Khoản",
  "profile.view.deleting": "Đang xóa...",
  "profile.view.deleteTitle": "Xóa Tài Khoản",
  "profile.view.deleteConfirm":
    "Bạn có chắc chắn muốn xóa tài khoản của mình? Hành động này không thể hoàn tác và sẽ xóa vĩnh viễn tất cả dữ liệu của bạn.",
  "profile.view.cancel": "Hủy",
  "profile.view.deleteError": "Không thể xóa tài khoản.",
  "profile.view.deleteGeneralError": "Đã xảy ra lỗi khi xóa tài khoản.",
  "profile.view.deleteSuccessTitle": "Xóa Tài Khoản Thành Công",
  "profile.view.deleteSuccessMessage":
    "Tài khoản của bạn đã được xóa vĩnh viễn. Bạn sẽ được chuyển hướng đến trang đăng nhập trong vài giây.",

  // Progress Tracker
  "progress.learningProgress": "Tiến Độ Học Tập",
  "progress.masteryAchieved":
    "🎉 Đã thành thạo! Bạn đã hoàn thành cả 3 cấp độ.",
  "progress.currentlyOn": "Hiện tại ở",
  "progress.recognition": "Nhận Biết",
  "progress.expression": "Diễn Đạt",
  "progress.application": "Ứng Dụng",
  "progress.level1": "Cấp Độ 1",
  "progress.level2": "Cấp Độ 2",
  "progress.level3": "Cấp Độ 3",
  "progress.basicUnderstanding": "Hiểu biết và ghi nhớ cơ bản",
  "progress.explainConcepts": "Giải thích khái niệm bằng lời của bạn",
  "progress.applyKnowledge": "Áp dụng kiến thức vào tình huống thực tế",
  "progress.completed": "Hoàn Thành",
  "progress.current": "Hiện Tại",
  "progress.locked": "Bị Khóa",
  "progress.inProgress": "Đang Thực Hiện",
  "progress.complete": "Hoàn Thành",
  "progress.conceptMastered": "Đã Thành Thạo Khái Niệm!",
  "progress.allLevelsComplete":
    "Bạn đã hoàn thành thành công cả 3 cấp độ cho khái niệm này. Nó sẽ xuất hiện ít thường xuyên hơn trong các bài ôn tập của bạn.",
  "progress.overallProgress": "Tiến Độ Tổng Thể",
  "progress.levelsCompleted": "cấp độ hoàn thành",
  "progress.of": "trên",

  // Skip Loading Overlay
  "skipLoading.recognition": "Nhận Biết",
  "skipLoading.expression": "Diễn Đạt",
  "skipLoading.application": "Ứng Dụng",
  "skipLoading.review": "Ôn Tập",
  "skipLoading.movingToNext": "Chuyển Sang Mục Tiếp Theo",
  "skipLoading.level": "Cấp Độ",
  "skipLoading.preparingSession": "Đang chuẩn bị phiên học của bạn...",
  "skipLoading.processingRequest": "Đang xử lý yêu cầu của bạn...",
  "skipLoading.preparingNext": "Đang chuẩn bị mục học tiếp theo...",
  "skipLoading.updatingProgress": "Đang cập nhật tiến độ của bạn...",
  "skipLoading.movingNext": "Chuyển sang mục tiếp theo...",
  "skipLoading.complete": "Hoàn Thành",
  "skipLoading.preparingStudy": "Chuẩn bị phiên học của bạn",
  "skipLoading.movingNextItem": "Chuyển sang mục học tiếp theo",
  "skipLoading.updatingYourProgress": "Cập nhật tiến độ của bạn",
  "skipLoading.takingMoment":
    "Đang dành chút thời gian để chuẩn bị trải nghiệm học tập tiếp theo của bạn...",

  // Skip Atom Confirmation
  "skipAtom.title": "Bỏ Qua Atom Hiện Tại",
  "skipAtom.aboutToSkip": "Bạn sắp bỏ qua",
  "skipAtom.atLevel": "ở Cấp Độ",
  "skipAtom.note": "Ghi Chú",
  "skipAtom.markedIncomplete":
    "Atom này sẽ được đánh dấu là chưa hoàn thành và bạn sẽ chuyển sang atom tiếp theo.",
  "skipAtom.reviewFuture":
    "Bạn có thể ôn tập các atom đã bỏ qua trong các phiên học tương lai.",
  "skipAtom.nextAtom": "Atom Tiếp Theo",
  "skipAtom.lastAtomInSession": "Atom Cuối Cùng Trong Phiên",
  "skipAtom.lastAtomDescription":
    "Đây là atom cuối cùng trong phiên học hiện tại của bạn. Bỏ qua sẽ hoàn thành phiên học.",
  "skipAtom.whatToDo": "Bạn muốn làm gì?",
  "skipAtom.keepLearning": "Tiếp Tục Học",
  "skipAtom.continueWithAtom": "Tiếp tục với atom này và hoàn thành cấp độ",
  "skipAtom.stayHere": "Ở Lại Đây",
  "skipAtom.skipAtomButton": "Bỏ Qua Atom",
  "skipAtom.completeSession": "Hoàn thành phiên học",
  "skipAtom.moveToNext": "Chuyển sang atom tiếp theo và tiếp tục học",
  "skipAtom.endSession": "Kết Thúc Phiên",
  "skipAtom.nextAtomButton": "Atom Tiếp Theo",
  "skipAtom.endSessionProgress":
    "Bạn đã đến cuối phiên học. Tiến bộ tuyệt vời!",
  "skipAtom.skippedPrioritized":
    "Các atom đã bỏ qua sẽ được ưu tiên trong các phiên ôn tập tương lai.",

  // Self Evaluation Form
  "selfEvaluation.title": "Tự Đánh Giá",
  "selfEvaluation.subtitle":
    "Bạn cảm thấy như thế nào về sự hiểu biết của mình về atom này?",
  "selfEvaluation.congratulations": "Chúc mừng! Bạn đã hoàn thành cả ba cấp độ",
  "selfEvaluation.completedDescription":
    "Bạn đã thành công hoàn thành Nhận Biết, Diễn Đạt và Ứng Dụng cho",
  "selfEvaluation.level": "Cấp Độ",
  "selfEvaluation.overallScore": "Điểm Tổng Thể",

  // Confidence Section
  "selfEvaluation.confidenceQuestion":
    "Bạn cảm thấy tự tin như thế nào về khái niệm này?",
  "selfEvaluation.confidenceDescription":
    "Bất kể kết quả của bạn, bạn tự tin đến mức nào về sự hiểu biết của mình?",
  "selfEvaluation.confidence.notAtAll": "Hoàn toàn không tự tin",
  "selfEvaluation.confidence.slightly": "Hơi tự tin",
  "selfEvaluation.confidence.moderately": "Tự tin vừa phải",
  "selfEvaluation.confidence.very": "Rất tự tin",
  "selfEvaluation.confidence.extremely": "Cực kỳ tự tin",

  // Mastery Section
  "selfEvaluation.masteryQuestion":
    "Bạn cảm thấy mình đã thành thạo khái niệm này như thế nào?",
  "selfEvaluation.masteryDescription":
    "Đánh giá trung thực của bạn về mức độ thành thạo",
  "selfEvaluation.mastery.needMuchMore": "Cần luyện tập nhiều hơn nữa",
  "selfEvaluation.mastery.needSomeMore": "Cần luyện tập thêm một chút",
  "selfEvaluation.mastery.adequate": "Hiểu biết đầy đủ",
  "selfEvaluation.mastery.good": "Hiểu biết tốt",
  "selfEvaluation.mastery.complete": "Thành thạo hoàn toàn",

  // Review Section
  "selfEvaluation.reviewQuestion":
    "Bạn có muốn ôn tập khái niệm này sớm hơn không?",
  "selfEvaluation.reviewDescription":
    "Ngay cả khi bạn đạt điểm cao, bạn có thể chọn ôn tập khái niệm này sớm hơn nếu bạn chưa cảm thấy hoàn toàn tự tin",
  "selfEvaluation.normalReview": "Tôi tự tin - lên lịch ôn tập bình thường",
  "selfEvaluation.earlierReview":
    "Tôi muốn ôn tập sớm hơn để củng cố hiểu biết",

  // Notes Section
  "selfEvaluation.notesTitle": "Ghi Chú Bổ Sung (Tùy Chọn)",
  "selfEvaluation.notesDescription":
    "Bất kỳ suy nghĩ, khó khăn hoặc hiểu biết nào về khái niệm này?",
  "selfEvaluation.notesPlaceholder":
    "Chia sẻ suy nghĩ của bạn về trải nghiệm học tập này...",

  // Submit Section
  "selfEvaluation.completeButton": "Hoàn Thành Ôn Tập Atom",
  "selfEvaluation.earlierSchedule":
    "Atom này sẽ được lên lịch ôn tập trong vòng 1-2 ngày",
  "selfEvaluation.normalSchedule":
    "Atom này sẽ được lên lịch ôn tập trong {{days}} ngày",

  "progress.atom": "Atom",

  "progress.failed": "Thất Bại",
  "progress.skipped": "Bỏ Qua",
  "progress.pending": "Chờ Xử Lý",
  "progress.score": "Điểm",
  "progress.condensedView": "Chế Độ Thu Gọn",

  // ========================================
  // COPY THESE LINES TO YOUR vi.ts FILE
  // ========================================
  // Add these at the bottom of your vi object, before the closing };

  // Review States
  "reviewStates.loadingMessage": "Đang tải atoms ôn tập của bạn...",
  "reviewStates.failedToLoad": "Không Thể Tải Atoms Ôn Tập",
  "reviewStates.goToLogin": "Đến Trang Đăng Nhập",
  "reviewStates.tryAgain": "Thử Lại",
  "reviewStates.noReviewAtoms": "Không Có Atoms Ôn Tập",
  "reviewStates.caughtUpMessage":
    "Tuyệt vời! Bạn đã hoàn thành tất cả bài ôn tập.",

  // ========================================
  // COPY THESE LINES TO YOUR vi.ts FILE
  // ========================================
  // Add these at the bottom of your vi object, before the closing };

  // Review Progress Notifications
  "notifications.learningProgress": "Tiến Độ Học Tập",
  "notifications.levels": "cấp độ",
  "notifications.mastered": "Đã Thành Thạo!",
  "notifications.greatProgress": "Tiến Bộ Tuyệt Vời!",
  "notifications.levelUnlocked": "Đã Mở Khóa Cấp Độ {{level}}!",
  "notifications.canReviewAt": "Bây giờ bạn có thể ôn tập",
  "notifications.atLevel": "ở Cấp Độ",
  "notifications.levelCompleted": "Hoàn Thành Cấp Độ {{level}}!",
  "notifications.excellentWork": "Làm tốt lắm!",
  "notifications.masteredLevel": "Bạn đã thành thạo Cấp Độ {{level}} cho",
  "notifications.readyForNext": "Sẵn sàng cho Cấp Độ {{nextLevel}}?",
  "notifications.readyForMastery": "Bạn đã sẵn sàng để thành thạo!",
  "notifications.conceptMastered": "Đã Thành Thạo Khái Niệm!",
  "notifications.congratulations": "Chúc mừng! Bạn đã thành thạo",
  "notifications.masteredAllLevels":
    "qua cả 3 cấp độ. Khái niệm này sẽ xuất hiện ít hơn trong các bài ôn tập.",
  "notifications.levelChallenge": "Thử Thách Cấp Độ {{level}}",
  "notifications.needsMorePractice": "cần luyện tập thêm ở Cấp Độ {{level}}.",
  "notifications.willReturn":
    "Đừng lo - nó sẽ quay lại trong các phiên tương lai!",
  "notifications.unlocked": "Đã Mở Khóa",
  // Review Progress Notifications (thêm vào những cái đã có)

  "notifications.challenge": "Thử Thách",

  "notifications.for": "cho",
  "notifications.readyForLevel": "Sẵn sàng cho Cấp Độ",
  // Review Header
  "reviewHeader.todaysLearning": "Học Tập Hôm Nay",
  "reviewHeader.unifiedSession": "Phiên học thống nhất của bạn sẽ chứa",
  "reviewHeader.guide": "Hướng Dẫn",

  // Review Atom Card
  "reviewAtomCard.dueToday": "Hôm Nay",
  "reviewAtomCard.difficulty": "Độ Khó",
  "reviewAtomCard.notAvailable": "Chưa có",
  "reviewAtomCard.hideContent": "Ẩn Nội Dung",
  "reviewAtomCard.preview": "Xem Trước",
  "reviewAtomCard.reviewNow": "Ôn Tập Ngay",
  "reviewAtomCard.startReview": "Bắt Đầu Ôn Tập",
  // Demo Component
  "demo.title": "Demo Thanh Tiến Độ Responsive - Sửa Lỗi Overflow",
  "demo.problemSolved": "Đã Giải Quyết Vấn Đề",
  "demo.problemDescription":
    "Đã sửa lỗi overflow khi thanh tiến độ với nhiều atoms (25+) bị tràn container. Component hiện tự động thích ứng chế độ hiển thị dựa trên số lượng atoms.",
  "demo.numberOfAtoms": "Số Lượng Atoms",
  "demo.currentPosition": "Vị Trí Hiện Tại",
  "demo.currentDisplayMode": "Chế Độ Hiển Thị Hiện Tại",
  "demo.normal": "Bình Thường",
  "demo.condensed": "Thu Gọn",
  "demo.ultraCondensed": "Siêu Thu Gọn",
  "demo.summary": "Tóm Tắt",
  "demo.normalDescription":
    "Các đoạn đầy đủ với khoảng cách và kích thước bình thường",
  "demo.condensedDescription":
    "Các đoạn mỏng hơn với khoảng cách giảm để chứa nhiều atoms hơn",
  "demo.ultraCondensedDescription":
    "Chiều rộng đoạn tối thiểu không có khoảng trống để đạt mật độ tối đa",
  "demo.summaryDescription":
    "Thanh tiến độ với text tóm tắt cho số lượng atoms rất lớn",
  "demo.smallContainer": "Container Nhỏ (128px - ràng buộc gốc)",
  "demo.mediumContainer": "Container Trung Bình (256px)",
  "demo.largeContainer": "Container Lớn (toàn bộ chiều rộng)",
  "demo.sessionStatistics": "Thống Kê Phiên",
  "demo.remaining": "Còn Lại",

  // Report Popup
  "report.title": "Báo Cáo Vấn Đề",
  "report.subtitle":
    "Giúp chúng tôi cải thiện bằng cách báo cáo các vấn đề với câu hỏi hoặc đánh giá do AI tạo ra",
  "report.reportingFor": "Báo cáo vấn đề cho",
  "report.reasonLabel": "Bạn đang báo cáo loại vấn đề gì?",
  "report.selectReason": "Chọn lý do...",
  "report.titleLabel": "Tiêu Đề Báo Cáo",
  "report.titlePlaceholder": "Tóm tắt ngắn về vấn đề...",
  "report.descriptionLabel": "Mô Tả Chi Tiết",
  "report.descriptionPlaceholder":
    "Vui lòng cung cấp thông tin chi tiết về vấn đề. Bao gồm những gì bạn mong đợi so với những gì thực sự xảy ra...",
  "report.submitting": "Đang Gửi...",
  "report.submitButton": "Gửi Báo Cáo",
  "report.note": "Lưu Ý",
  "report.noteDescription":
    "Báo cáo của bạn giúp chúng tôi cải thiện hệ thống AI. Chúng tôi xem xét tất cả báo cáo và sử dụng chúng để nâng cao độ chính xác của việc tạo câu hỏi và đánh giá.",
  "report.titleRequired": "Tiêu đề là bắt buộc",
  "report.titleMinLength": "Tiêu đề phải có ít nhất 5 ký tự",
  "report.titleMaxLength": "Tiêu đề phải ít hơn 200 ký tự",
  "report.descriptionRequired": "Mô tả là bắt buộc",
  "report.descriptionMinLength": "Mô tả phải có ít nhất 10 ký tự",
  "report.descriptionMaxLength": "Mô tả phải ít hơn 2000 ký tự",
  "report.reasonRequired": "Vui lòng chọn lý do cho báo cáo của bạn",

  // Pause Session Notification
  "pauseSession.title": "🎯 Phiên Học Đã Tạm Dừng",
  "pauseSession.subtitle": "Sẵn sàng tiếp tục khi bạn muốn!",
  "pauseSession.message":
    "Phiên học của bạn đã được tạm dừng thành công. Bạn có thể tiếp tục bất cứ lúc nào để xây dựng kiến thức!",
  "pauseSession.resumeButton": "Tiếp Tục Phiên Học",
  "pauseSession.continueBrowsing": "Tiếp Tục Duyệt Web",
  "pauseSession.autoHideIn": "Tự động ẩn sau",
  "pauseSession.sessionId": "ID Phiên",
  "pauseSession.level": "Cấp Độ",
  "pauseSession.recognition": "Nhận Biết",
  "pauseSession.expression": "Diễn Đạt",
  "pauseSession.application": "Ứng Dụng",
  "pauseSession.review": "Ôn Tập",
  "pauseSession.basicUnderstanding": "Hiểu biết và ghi nhớ cơ bản",
  "pauseSession.explainConcepts": "Giải thích khái niệm bằng lời của bạn",
  "pauseSession.applyKnowledge": "Áp dụng kiến thức vào tình huống thực tế",
  "pauseSession.learningSession": "Phiên học tập",

  // Level Progress Notification
  "levelProgress.levelUnlocked": "Đã Mở Khóa Cấp Độ {{level}}!",
  "levelProgress.levelCompleted": "Hoàn Thành Cấp Độ {{level}}!",
  "levelProgress.masteryAchieved": "Đã Thành Thạo!",
  "levelProgress.allLevelsCompleted": "Tất cả cấp độ đã hoàn thành",
  "levelProgress.canNowReview":
    'Bây giờ bạn có thể ôn tập "{{atomTitle}}" ở Cấp Độ {{level}}!',
  "levelProgress.greatJobCompleting":
    'Làm tốt lắm khi hoàn thành Cấp Độ {{level}} cho "{{atomTitle}}"!',
  "levelProgress.masteredAcrossLevels":
    'Bạn đã thành thạo "{{atomTitle}}" qua cả 3 cấp độ!',
  "levelProgress.progress": "Tiến Độ",
  "levelProgress.ofLevels": "trên 3 cấp độ",
  "levelProgress.conceptMaster": "Bậc Thầy Khái Niệm",
  "levelProgress.conceptNowMastered": "Khái niệm này giờ đã được thành thạo!",
  "levelProgress.next": "Tiếp Theo",
  "levelProgress.nextLevel": "Cấp Độ {{level}} - {{levelName}}",
  "levelProgress.recognition": "Nhận Biết",
  "levelProgress.expression": "Diễn Đạt",
  "levelProgress.application": "Ứng Dụng",
  "levelProgress.mastery": "Thành Thạo",
  "levelProgress.completeUnderstanding": "Đã đạt được hiểu biết hoàn toàn",
  "levelProgress.basicUnderstanding": "Hiểu biết và ghi nhớ cơ bản",
  "levelProgress.explainConcepts": "Giải thích khái niệm bằng lời của bạn",
  "levelProgress.applyKnowledge": "Áp dụng kiến thức vào tình huống thực tế",

  // Pagination Controls
  "pagination.showing": "Hiển thị",
  "pagination.of": "trên",

  // Color Palette Demo
  "colorDemo.title": "Thanh Tiến Độ Phân Đoạn - Bảng Màu",
  "colorDemo.completed": "Hoàn Thành",
  "colorDemo.completedDescription": "Atoms đã hoàn thành thành công",
  "colorDemo.completedUsage": "Atoms đã được hoàn thành thành công",
  "colorDemo.active": "Đang Hoạt Động",
  "colorDemo.activeDescription": "Atom hiện đang hoạt động",
  "colorDemo.activeUsage":
    "Atom hiện đang được làm việc (với hiệu ứng nhấp nháy)",
  "colorDemo.skippedFailed": "Bỏ Qua/Thất Bại",
  "colorDemo.skippedFailedDescription": "Atoms bị bỏ qua hoặc thất bại",
  "colorDemo.skippedFailedUsage": "Atoms đã bị bỏ qua hoặc thất bại",
  "colorDemo.pending": "Chờ Xử Lý",
  "colorDemo.pendingDescription": "Chưa được thử",
  "colorDemo.pendingUsage": "Atoms chưa được thử",
  "colorDemo.tailwind": "Tailwind",
  "colorDemo.hex": "Hex",
  "colorDemo.usage": "Sử Dụng",
  "colorDemo.livePreview": "Xem Trước Trực Tiếp",
  "colorDemo.progressCounter": "Bộ Đếm Tiến Độ",
  "colorDemo.progressCounterDescription":
    'Hiển thị "3 / 5" vì chúng ta hiện đang ở atom 3 trên tổng 5 atoms, bất kể trạng thái hoàn thành. Bộ đếm cập nhật ngay lập tức khi chuyển sang atom tiếp theo.',
  "colorDemo.accessibilityNotes": "Ghi Chú Về Khả Năng Tiếp Cận",
  "colorDemo.wcagCompliant":
    "Tất cả màu sắc đều đáp ứng yêu cầu tương phản WCAG AA",
  "colorDemo.ringEffects":
    "Hiệu ứng viền cung cấp sự phân biệt trực quan bổ sung",
  "colorDemo.smoothTransitions":
    "Chuyển tiếp mượt mà nâng cao trải nghiệm người dùng",
  "colorDemo.colorblindFriendly": "Bảng màu thân thiện với người mù màu",

  // Atom Card
  "atomCard.reviewed": "Đã Ôn Tập",
  "atomCard.editAtom": "Chỉnh sửa atom",
  "atomCard.archiveAtom": "Lưu trữ atom",
  "atomCard.deleteAtom": "Xóa atom",

  // Settings Messages
'settings.noChangesToSave': 'Không có thay đổi nào để lưu',
'settings.languageUpdated': 'Đã cập nhật ngôn ngữ thành công!',
'settings.errorSaving': 'Lỗi khi lưu cài đặt!',
'settings.saving': 'Đang lưu...',
};
