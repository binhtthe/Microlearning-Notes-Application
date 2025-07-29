// utils/chatWidgetConfig.ts

// Danh sách các trang ĐƯỢC PHÉP hiện chatbox
export const ALLOWED_CHAT_PAGES = [
             // Trang chủ
  '/home',
  '/payment',  
  '/atoms/all',
  '/notes/by-user',   
  '/reviews/unified/atomDueReview', 
  '/notes/recyclebin',
      // Home dashboard           // Notes page      // Reviews page         // Library page
  // Thêm/bớt pages tùy ý bạn
]

// Danh sách các trang BỊ CẤM (alternative approach)
export const BLOCKED_CHAT_PAGES = [
          // Tránh trùng với trang chat chính
  '/auth',          // Trang đăng nhập
  '/admin',         // Trang admin
]

// Hàm kiểm tra page hiện tại có được phép hiện chat không
export const isChatAllowedOnPage = (pathname: string): boolean => {
  // Cách 1: Dùng whitelist (allowed pages)
  return ALLOWED_CHAT_PAGES.includes(pathname)
  
  // Cách 2: Dùng blacklist (blocked pages) - comment out nếu dùng cách 1
  // return !BLOCKED_CHAT_PAGES.includes(pathname)
}


// Cài đặt mặc định cho widget
export const CHAT_WIDGET_CONFIG = {
  defaultPosition: {
    x: 'calc(100vw - 80px)',  // Góc dưới phải
    y: 'calc(100vh - 80px)'
  },
  buttonSize: {
    desktop: '60px',
    mobile: '50px'
  },
  popupSize: {
    width: '400px',
    height: '600px',
    mobileFullScreen: true
  }
}