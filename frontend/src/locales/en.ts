// locales/en.ts
import { Translations } from "../types/language";

export const en: Translations = {
  // Navigation & Layout
  "nav.home": "Home",
  "nav.dashboard": "Dashboard",
  "nav.notes": "Notes",
  "nav.allNotes": "All Notes",
  "nav.pricing": "Pricing",
  "nav.recycleBin": "Recycle Bin",
  "nav.allAtoms": "All Atoms",
  "nav.archive": "Archive",
  "nav.mindmaps": "Mindmaps",
  "nav.recallStudio": "Recall Studio",
  "nav.chatAI": "Chat AI",
  "nav.reviewQueue": "Review Queue",
  "nav.progress": "Progress",
  "nav.favorites": "Favorites",
  "nav.settings": "Settings",
  "nav.logout": "Logout",
  "nav.addNew": "Add new",
  "nav.notifications": "Notifications",

  // App Info
  "app.title": "MicroNotes",
  "app.subtitle": "Microlearning application",
  "app.description":
    "Transform your knowledge into atomic insights with AI-powered spaced repetition and mindmaps",

  // User Interface
  "ui.newNote": "New Note",
  "ui.search": "Search atoms, notes, or concepts...",
  "ui.workspace": "Workspace",
  "ui.private": "Private",
  "ui.proPlan": "Pro Plan",
  "ui.expandSidebar": "Expand sidebar",
  "ui.collapseSidebar": "Collapse sidebar",

  // Language Settings
  "language.settings": "Language Settings",
  "language.description": "Configure your language and regional preferences",
  "language.display": "Display Language",
  "language.english": "English",
  "language.vietnamese": "Vietnamese",
  "language.japanese": "Japanese",
  "language.korean": "Korean",
  "language.chinese.simplified": "Chinese (Simplified)",
  "language.chinese.traditional": "Chinese (Traditional)",

  // Common Buttons
  "button.cancel": "Cancel",
  "button.save": "Save Changes",
  "button.create": "Create",
  "button.edit": "Edit",
  "button.delete": "Delete",
  "button.confirm": "Confirm",
  "button.close": "Close",
  "button.back": "Back",
  "button.next": "Next",
  "button.submit": "Submit",
  "button.reset": "Reset",

  // Messages
  "message.saved": "Settings saved successfully!",
  "message.loading": "Loading...",
  "message.error": "An error occurred",
  "message.success": "Operation completed successfully",
  "message.confirm.delete": "Are you sure you want to delete this item?",

  // Common Labels
  "label.name": "Name",
  "label.email": "Email",
  "label.password": "Password",
  "label.description": "Description",
  "label.title": "Title",
  "label.date": "Date",
  "label.status": "Status",
  "label.actions": "Actions",

  // Notes
  "notes.title": "Notes",
  "notes.create": "Create Note",
  "notes.edit": "Edit Note",
  "notes.delete": "Delete Note",
  "notes.search": "Search notes...",
  "notes.empty": "No notes found",

  // Dashboard
  "dashboard.welcome": "Welcome back",
  "dashboard.goodMorning": "Good morning",
  "dashboard.goodAfternoon": "Good afternoon",
  "dashboard.goodEvening": "Good evening",
  "dashboard.stats": "Statistics",
  "dashboard.recent": "Recent Activity",
  "dashboard.caughtUp": "Great job! You're all caught up with your reviews.",
  "dashboard.loadingReviews": "Loading your review schedule...",
  "dashboard.loadingError": "Having trouble loading your review data.",
  "dashboard.knowledgeHealth": "Knowledge Health",
  "dashboard.totalAtoms": "Total Atoms",
  "dashboard.reviewStreak": "Review Streak",

  // Progress Counter Test
  "progressTest.title": "Dynamic Progress Bar Test - Any Number of Atoms",
  "progressTest.description":
    "This test demonstrates that the SegmentedProgressBar component dynamically adapts to any number of atoms with intelligent responsive behavior to prevent overflow:",
  "progressTest.normalMode":
    "1-15 atoms: Normal segmented view with full visual segments",
  "progressTest.condensedMode":
    "16-30 atoms: Condensed mode with thinner segments and no gaps",
  "progressTest.ultraCondensedMode":
    "31-50 atoms: Ultra-condensed mode with minimal segment width",
  "progressTest.summaryMode":
    "50+ atoms: Summary mode with progress bar and text indicators",
  "progressTest.scenario": "Scenario",
  "progressTest.expected": "Expected",
  "progressTest.actual": "Actual",
  "progressTest.currentIndex": "Current Index",
  "progressTest.totalAtoms": "Total Atoms",
  "progressTest.completed": "Completed",
  "progressTest.correct": "✅ Correct",
  "progressTest.incorrect": "❌ Incorrect",
  "progressTest.responsiveModes": "Responsive Display Modes",
  "progressTest.normalModeTitle": "Normal Mode (8 atoms)",
  "progressTest.condensedModeTitle": "Condensed Mode (20 atoms)",
  "progressTest.summaryModeTitle": "Summary Mode (60 atoms)",
  "progressTest.features": "Dynamic Progress Bar Features",
  "progressTest.flexibleCount":
    "Flexible Atom Count: Works with any number of atoms (1, 3, 8, 15, 50, etc.)",
  "progressTest.dynamicSegments":
    "Dynamic Segments: Creates exactly totalAtoms number of visual segments",
  "progressTest.responsiveWidth":
    "Responsive Width: Each segment width = 100% / totalAtoms",
  "progressTest.currentPosition":
    "Current Position: currentAtomIndex + 1 (1-based indexing)",
  "progressTest.displayFormat":
    'Display Format: "currentPosition / totalAtoms"',
  "progressTest.realTimeUpdates":
    "Real-time Updates: Immediately when moving to next atom (skip/fail/complete)",
  "progressTest.levelConsistency":
    "Level Consistency: Stays same during level transitions within atom",
  "dashboard.weeklyProgress": "Weekly Progress",
  "dashboard.days": "days",

  // Today's Review
  "todayReview.title": "Today's Review",
  "todayReview.loadingAtoms": "Loading atoms...",
  "todayReview.unableToLoad": "Unable to load atoms",
  "todayReview.noAtoms": "No atoms to review today",
  "todayReview.dailySession": "Your daily unified session will contain",
  "todayReview.priorityAtoms": "priority atoms",
  "todayReview.estimatedTime": "min",
  "todayReview.viewAll": "View All",
  "todayReview.loadingReviews": "Loading your review atoms...",
  "todayReview.noAtomsTitle": "No atoms to review today",
  "todayReview.caughtUpMessage":
    "Great job! You're all caught up with your reviews.",
  "todayReview.createNewNotes": "Create New Notes",
  "todayReview.overdue": "Overdue",
  "todayReview.level": "Level",
  "todayReview.noTags": "No tags",
  "todayReview.more": "More",
  "todayReview.startSession": "Start Daily Review Session",
  "todayReview.continueSession": "Continue Daily Review Session",
  "todayReview.atoms": "atoms",
  "todayReview.starting": "Starting Session...",
  "todayReview.resuming": "Resuming...",

  // Forms
  "form.required": "This field is required",
  "form.invalid.email": "Please enter a valid email address",
  "form.invalid.password": "Password must be at least 8 characters long",

  // Quick Actions
  "quickActions.title": "Quick Actions",
  "quickActions.createNote": "Create New Note",
  "quickActions.exploreGraph": "Explore Knowledge Graph",
  "quickActions.practiceRecall": "Practice Recall",
  "quickActions.viewAnalytics": "View Analytics",
  // Recent Notes
  "recentNotes.title": "Recent Notes",
  "recentNotes.noNotes": "No recent notes",
  "recentNotes.untitled": "Untitled",
  "recentNotes.atoms": "atoms",
  "recentNotes.unknown": "Unknown",

  // Learning Activity
  "learningActivity.title": "Learning Activity",
  "learningActivity.studySessions": "study sessions in the last year",
  "learningActivity.activitySettings": "Activity Settings",
  "learningActivity.trackingSessions": "Learn how we track study sessions",
  "learningActivity.less": "Less",
  "learningActivity.more": "More",
  "learningActivity.noSessions": "No study sessions on this day",
  "learningActivity.oneSession": "1 study session on this day",
  "learningActivity.multipleSessions": "study sessions on this day",
  "learningActivity.mon": "Mon",
  "learningActivity.wed": "Wed",
  "learningActivity.fri": "Fri",

  // Learning Insights
  "learningInsights.title": "Learning Insights",
  "learningInsights.description":
    "AI-powered recommendations to optimize your learning",
  "learningInsights.optimalStudyTime": "Optimal Study Time",
  "learningInsights.peakPerformance":
    "Your peak learning performance is between 9-11 AM",
  "learningInsights.focusAreas": "Focus Areas",
  "learningInsights.strengthenConnections":
    "Strengthen connections in Machine Learning concepts",
  "learningInsights.knowledgeGaps": "Knowledge Gaps",
  "learningInsights.unconnectedAtoms":
    "3 unconnected atoms detected in your knowledge graph",

  // Change Password
  "changePassword.title": "Change Password",
  "changePassword.description": "Update your account password",
  "changePassword.currentPassword": "Current Password",
  "changePassword.newPassword": "New Password",
  "changePassword.confirmPassword": "Confirm New Password",
  "changePassword.enterCurrent": "Enter current password",
  "changePassword.enterNew": "Enter new password",
  "changePassword.confirmNew": "Confirm new password",
  "changePassword.cancel": "Cancel",
  "changePassword.update": "Update Password",
  "changePassword.updating": "Updating...",
  "changePassword.showPassword": "Show password",
  "changePassword.hidePassword": "Hide password",
  "changePassword.required": "Password is required",
  "changePassword.minLength": "Password must be at least 8 characters long",
  "changePassword.lowercase":
    "Password must contain at least one lowercase letter",
  "changePassword.uppercase":
    "Password must contain at least one uppercase letter",
  "changePassword.number": "Password must contain at least one number",
  "changePassword.special":
    "Password must contain at least one special character",
  "changePassword.fillFields": "Please fill in all fields",
  "changePassword.noMatch": "New passwords do not match",
  "changePassword.mustDiffer":
    "New password must be different from current password",

  // Preferences
  "preferences.title": "Preference Settings",
  "preferences.description": "Customize your application preferences",
  "preferences.appearance": "Appearance",
  "preferences.theme": "Theme",
  "preferences.themeDescription": "Choose your preferred theme",
  "preferences.review": "Review",
  "preferences.difficulty": "Difficulty",
  "preferences.difficultyDescription": "How hard should your reviews be?",
  "preferences.mode": "Mode",
  "preferences.modeDescription": "Choose your review mode",
  "preferences.notifications": "Notifications",
  "preferences.notification": "Notification",
  "preferences.notificationDescription": "How often to notify you",
  "preferences.learningStyle": "Learning Style",
  "preferences.style": "Style",
  "preferences.styleDescription": "Your preferred learning style",
  "preferences.autoSave": "Auto-save",
  "preferences.autoSaveDescription": "Automatically save changes",
  "preferences.loading": "Loading...",
  "preferences.light": "Light",
  "preferences.dark": "Dark",
  "preferences.auto": "Auto",
  "preferences.easy": "Easy",
  "preferences.medium": "Medium",
  "preferences.hard": "Hard",
  "preferences.spaced": "Spaced",
  "preferences.classic": "Classic",
  "preferences.daily": "Daily",
  "preferences.none": "None",
  "preferences.visual": "Visual",
  "preferences.auditory": "Auditory",
  "preferences.reading": "Reading",
  "preferences.writing": "Writing",
  "preferences.kinesthetic": "Kinesthetic",

  // Settings Page
  "settings.title": "Settings",
  "settings.preference": "Preference",
  "settings.changePassword": "Change Password",
  "settings.language": "Language",
  "settings.profile": "Profile",

  // Delete Account
  "deleteAccount.button": "Delete Account",
  "deleteAccount.title": "Delete Account",
  "deleteAccount.confirmMessage":
    "Are you sure you want to delete your account? This action cannot be undone and will permanently delete all your data.",
  "deleteAccount.deleting": "Deleting...",
  "deleteAccount.cancel": "Cancel",
  "deleteAccount.error": "An error occurred while deleting the account",
  "deleteAccount.successTitle": "Account Deleted Successfully",
  "deleteAccount.successMessage":
    "Your account has been permanently deleted. You will be redirected to the login page in a few seconds.",

  // User Profile Edit
  "profile.edit.title": "Edit Profile",
  "profile.edit.firstName": "First Name",
  "profile.edit.lastName": "Last Name",
  "profile.edit.aboutMe": "About Me",
  "profile.edit.aboutMeDescription": "Tell us about yourself",
  "profile.edit.bioPlaceholder": "Write something about yourself...",
  "profile.edit.changeAvatar": "Change Avatar",
  "profile.edit.uploading": "Uploading...",
  "profile.edit.cancel": "Cancel",
  "profile.edit.saveChanges": "Save Changes",
  "profile.edit.firstNameRequired": "First name is required",
  "profile.edit.lastNameRequired": "Last name is required",
  "profile.edit.invalidImageFormat":
    "Please select a valid image file (JPEG, PNG, JPG)",
  "profile.edit.fileSizeError": "File size must be less than 5MB",
  "profile.edit.uploadError": "Failed to upload image. Please try again.",
  "profile.edit.uploadGeneralError":
    "An error occurred while uploading the image. Please try again.",

  // User Profile View
  "profile.view.loading": "Loading...",
  "profile.view.noProfile": "No profile found",
  "profile.view.email": "Email",
  "profile.view.bio": "Bio",
  "profile.view.noBio": "No bio provided",
  "profile.view.deleteAccount": "Delete Account",
  "profile.view.deleting": "Deleting...",
  "profile.view.deleteTitle": "Delete Account",
  "profile.view.deleteConfirm":
    "Are you sure you want to delete your account? This action cannot be undone and will permanently delete all your data.",
  "profile.view.cancel": "Cancel",
  "profile.view.deleteError": "Failed to delete account.",
  "profile.view.deleteGeneralError":
    "An error occurred while deleting the account.",
  "profile.view.deleteSuccessTitle": "Account Deleted Successfully",
  "profile.view.deleteSuccessMessage":
    "Your account has been permanently deleted. You will be redirected to the login page in a few seconds.",

  // Progress Tracker
  "progress.learningProgress": "Learning Progress",
  "progress.masteryAchieved":
    "🎉 Mastery achieved! You've completed all 3 levels.",
  "progress.currentlyOn": "Currently on",
  "progress.recognition": "Recognition",
  "progress.expression": "Expression",
  "progress.application": "Application",
  "progress.level1": "Level 1",
  "progress.level2": "Level 2",
  "progress.level3": "Level 3",
  "progress.basicUnderstanding": "Basic understanding and recall",
  "progress.explainConcepts": "Explain concepts in your own words",
  "progress.applyKnowledge": "Apply knowledge to real scenarios",
  "progress.completed": "Completed",
  "progress.current": "Current",
  "progress.locked": "Locked",
  "progress.inProgress": "In Progress",
  "progress.complete": "Complete",
  "progress.conceptMastered": "Concept Mastered!",
  "progress.allLevelsComplete":
    "You've successfully completed all 3 levels for this concept. It will now appear less frequently in your reviews.",
  "progress.overallProgress": "Overall Progress",
  "progress.levelsCompleted": "levels completed",
  "progress.of": "of",

  // Skip Loading Overlay
  "skipLoading.recognition": "Recognition",
  "skipLoading.expression": "Expression",
  "skipLoading.application": "Application",
  "skipLoading.review": "Review",
  "skipLoading.movingToNext": "Moving to Next Item",
  "skipLoading.level": "Level",
  "skipLoading.preparingSession": "Preparing your study session...",
  "skipLoading.processingRequest": "Processing your request...",
  "skipLoading.preparingNext": "Preparing next learning item...",
  "skipLoading.updatingProgress": "Updating your progress...",
  "skipLoading.movingNext": "Moving to next item...",
  "skipLoading.complete": "Complete",
  "skipLoading.preparingStudy": "Preparing your study session",
  "skipLoading.movingNextItem": "Moving to next learning item",
  "skipLoading.updatingYourProgress": "Updating your progress",
  "skipLoading.takingMoment":
    "Taking a moment to prepare your next learning experience...",

  "skipAtom.title": "Skip Current Atom",
  "skipAtom.aboutToSkip": "You're about to skip",
  "skipAtom.atLevel": "at Level",
  "skipAtom.note": "Note",
  "skipAtom.markedIncomplete":
    "This atom will be marked as incomplete and you'll move to the next atom.",
  "skipAtom.reviewFuture": "You can review skipped atoms in future sessions.",
  "skipAtom.nextAtom": "Next Atom",
  "skipAtom.lastAtomInSession": "Last Atom in Session",
  "skipAtom.lastAtomDescription":
    "This is the last atom in your current session. Skipping will complete the session.",
  "skipAtom.whatToDo": "What would you like to do?",
  "skipAtom.keepLearning": "Keep Learning",
  "skipAtom.continueWithAtom": "Continue with this atom and complete the level",
  "skipAtom.stayHere": "Stay Here",
  "skipAtom.skipAtomButton": "Skip Atom",
  "skipAtom.completeSession": "Complete session",
  "skipAtom.moveToNext": "Move to next atom and continue learning",
  "skipAtom.endSession": "End Session",
  "skipAtom.nextAtomButton": "Next Atom",
  "skipAtom.endSessionProgress":
    "You're at the end of your session. Great progress!",
  "skipAtom.skippedPrioritized":
    "Skipped atoms will be prioritized in future review sessions.",

  // ========================================
  // COPY THESE LINES TO YOUR en.ts FILE
  // ========================================
  // Add these at the bottom of your en object, before the closing };

  // Self Evaluation Form
  "selfEvaluation.title": "Self-Evaluation",
  "selfEvaluation.subtitle":
    "How do you feel about your understanding of this atom?",
  "selfEvaluation.congratulations":
    "Congratulations! You've completed all three levels",
  "selfEvaluation.completedDescription":
    "You've successfully worked through Recognition, Expression, and Application for",
  "selfEvaluation.level": "Level",
  "selfEvaluation.overallScore": "Overall Score",

  // Confidence Section
  "selfEvaluation.confidenceQuestion":
    "How confident do you feel about this concept?",
  "selfEvaluation.confidenceDescription":
    "Despite your performance, how confident are you in your understanding?",
  "selfEvaluation.confidence.notAtAll": "Not confident at all",
  "selfEvaluation.confidence.slightly": "Slightly confident",
  "selfEvaluation.confidence.moderately": "Moderately confident",
  "selfEvaluation.confidence.very": "Very confident",
  "selfEvaluation.confidence.extremely": "Extremely confident",

  // Mastery Section
  "selfEvaluation.masteryQuestion":
    "How well do you feel you've mastered this concept?",
  "selfEvaluation.masteryDescription":
    "Your honest assessment of your mastery level",
  "selfEvaluation.mastery.needMuchMore": "Need much more practice",
  "selfEvaluation.mastery.needSomeMore": "Need some more practice",
  "selfEvaluation.mastery.adequate": "Adequate understanding",
  "selfEvaluation.mastery.good": "Good understanding",
  "selfEvaluation.mastery.complete": "Complete mastery",

  // Review Section
  "selfEvaluation.reviewQuestion":
    "Would you like to review this concept sooner?",
  "selfEvaluation.reviewDescription":
    "Even if you scored well, you can choose to review this concept earlier if you don't feel completely confident",
  "selfEvaluation.normalReview": "I'm confident - schedule normal review",
  "selfEvaluation.earlierReview":
    "I'd like to review this sooner to reinforce my understanding",

  // Notes Section
  "selfEvaluation.notesTitle": "Additional Notes (Optional)",
  "selfEvaluation.notesDescription":
    "Any thoughts, difficulties, or insights about this concept?",
  "selfEvaluation.notesPlaceholder":
    "Share your thoughts about this learning experience...",

  // Submit Section
  "selfEvaluation.completeButton": "Complete Atom Review",
  "selfEvaluation.earlierSchedule":
    "This atom will be scheduled for review within 1-2 days",
  "selfEvaluation.normalSchedule":
    "This atom will be scheduled for review in {{days}} days",

  // ========================================
  // COPY THESE LINES TO YOUR en.ts FILE
  // ========================================
  // Add these at the bottom of your en object, before the closing };

  // Segmented Progress Bar
  "progress.atom": "Atom",
  "progress.failed": "Failed",
  "progress.skipped": "Skipped",
  "progress.pending": "Pending",
  "progress.score": "Score",
  "progress.condensedView": "Condensed View",

  // ========================================
  // COPY THESE LINES TO YOUR en.ts FILE
  // ========================================
  // Add these at the bottom of your en object, before the closing };

  // Review States
  "reviewStates.loadingMessage": "Loading your review atoms...",
  "reviewStates.failedToLoad": "Failed to Load Review Atoms",
  "reviewStates.goToLogin": "Go to Login",
  "reviewStates.tryAgain": "Try Again",
  "reviewStates.noReviewAtoms": "No Review Atoms Due",
  "reviewStates.caughtUpMessage":
    "Great job! You're all caught up with your reviews.",

  // ========================================
  // COPY THESE LINES TO YOUR en.ts FILE
  // ========================================
  // Add these at the bottom of your en object, before the closing };

  // Review Progress Notifications
  "notifications.learningProgress": "Learning Progress",
  "notifications.levels": "levels",
  "notifications.mastered": "Mastered!",
  "notifications.greatProgress": "Great Progress!",
  "notifications.levelUnlocked": "Level {{level}} Unlocked!",
  "notifications.canReviewAt": "You can now review",
  "notifications.atLevel": "at Level",
  "notifications.levelCompleted": "Level {{level}} Completed!",
  "notifications.excellentWork": "Excellent work!",
  "notifications.masteredLevel": "You've mastered Level {{level}} for",
  "notifications.readyForNext": "Ready for Level {{nextLevel}}?",
  "notifications.readyForMastery": "You're ready for mastery!",
  "notifications.conceptMastered": "Concept Mastered!",
  "notifications.congratulations": "Congratulations! You've mastered",
  "notifications.masteredAllLevels":
    "across all 3 levels. This concept will appear less frequently in reviews.",
  "notifications.levelChallenge": "Level {{level}} Challenge",
  "notifications.needsMorePractice": "needs more practice at Level {{level}}.",
  "notifications.willReturn":
    "Don't worry - it will return in future sessions!",
  "notifications.unlocked": "Unlocked",
  "notifications.challenge": "Challenge",
  "notifications.for": "for",
  "notifications.readyForLevel": "Ready for Level",
  // Review Header
  "reviewHeader.todaysLearning": "Today's Learning",
  "reviewHeader.unifiedSession": "Your unified session will contain",
  "reviewHeader.guide": "Guide",
  // Review Progress Notifications

  // Review Atom Card
  "reviewAtomCard.dueToday": "Due Today",
  "reviewAtomCard.difficulty": "Difficulty",
  "reviewAtomCard.notAvailable": "N/A",
  "reviewAtomCard.hideContent": "Hide Content",
  "reviewAtomCard.preview": "Preview",
  "reviewAtomCard.reviewNow": "Review Now",
  "reviewAtomCard.startReview": "Start Review",
  // Demo Component
  "demo.title": "Responsive Progress Bar Demo - Overflow Fix",
  "demo.problemSolved": "Problem Solved",
  "demo.problemDescription":
    "Fixed visual overflow issue where progress bars with many atoms (25+) would overflow their containers. The component now intelligently adapts its display mode based on atom count.",
  "demo.numberOfAtoms": "Number of Atoms",
  "demo.currentPosition": "Current Position",
  "demo.currentDisplayMode": "Current Display Mode",
  "demo.normal": "Normal",
  "demo.condensed": "Condensed",
  "demo.ultraCondensed": "Ultra-Condensed",
  "demo.summary": "Summary",
  "demo.normalDescription": "Full segments with normal spacing and sizing",
  "demo.condensedDescription":
    "Thinner segments with reduced spacing to fit more atoms",
  "demo.ultraCondensedDescription":
    "Minimal segment width with no gaps for maximum density",
  "demo.summaryDescription":
    "Progress bar with summary text for very large atom counts",
  "demo.smallContainer": "Small Container (128px width - original constraint)",
  "demo.mediumContainer": "Medium Container (256px width)",
  "demo.largeContainer": "Large Container (full width)",
  "demo.sessionStatistics": "Session Statistics",
  "demo.remaining": "Remaining",

  // Report Popup
  "report.title": "Report an Issue",
  "report.subtitle":
    "Help us improve by reporting problems with AI-generated questions or evaluations",
  "report.reportingFor": "Reporting issue for",
  "report.reasonLabel": "What type of issue are you reporting?",
  "report.selectReason": "Select a reason...",
  "report.titleLabel": "Report Title",
  "report.titlePlaceholder": "Brief summary of the issue...",
  "report.descriptionLabel": "Detailed Description",
  "report.descriptionPlaceholder":
    "Please provide detailed information about the issue. Include what you expected vs. what actually happened...",
  "report.submitting": "Submitting...",
  "report.submitButton": "Submit Report",
  "report.note": "Note",
  "report.noteDescription":
    "Your report helps us improve the AI system. We review all reports and use them to enhance question generation and evaluation accuracy.",
  "report.titleRequired": "Title is required",
  "report.titleMinLength": "Title must be at least 5 characters",
  "report.titleMaxLength": "Title must be less than 200 characters",
  "report.descriptionRequired": "Description is required",
  "report.descriptionMinLength": "Description must be at least 10 characters",
  "report.descriptionMaxLength":
    "Description must be less than 2000 characters",
  "report.reasonRequired": "Please select a reason for your report",

  // Pause Session Notification
  "pauseSession.title": "🎯 Session Paused",
  "pauseSession.subtitle": "Ready to continue when you are!",
  "pauseSession.message":
    "Your learning session was paused successfully. You can resume anytime to continue building your knowledge!",
  "pauseSession.resumeButton": "Resume Session",
  "pauseSession.continueBrowsing": "Continue Browsing",
  "pauseSession.autoHideIn": "Auto-hide in",
  "pauseSession.sessionId": "Session ID",
  "pauseSession.level": "Level",
  "pauseSession.recognition": "Recognition",
  "pauseSession.expression": "Expression",
  "pauseSession.application": "Application",
  "pauseSession.review": "Review",
  "pauseSession.basicUnderstanding": "Basic understanding and recall",
  "pauseSession.explainConcepts": "Explain concepts in your own words",
  "pauseSession.applyKnowledge": "Apply knowledge to real scenarios",
  "pauseSession.learningSession": "Learning session",

  // Level Progress Notification
  "levelProgress.levelUnlocked": "Level {{level}} Unlocked!",
  "levelProgress.levelCompleted": "Level {{level}} Completed!",
  "levelProgress.masteryAchieved": "Mastery Achieved!",
  "levelProgress.allLevelsCompleted": "All levels completed",
  "levelProgress.canNowReview":
    'You can now review "{{atomTitle}}" at Level {{level}}!',
  "levelProgress.greatJobCompleting":
    'Great job completing Level {{level}} for "{{atomTitle}}"!',
  "levelProgress.masteredAcrossLevels":
    'You\'ve mastered "{{atomTitle}}" across all 3 levels!',
  "levelProgress.progress": "Progress",
  "levelProgress.ofLevels": "of 3 levels",
  "levelProgress.conceptMaster": "Concept Master",
  "levelProgress.conceptNowMastered": "This concept is now mastered!",
  "levelProgress.next": "Next",
  "levelProgress.nextLevel": "Level {{level}} - {{levelName}}",
  "levelProgress.recognition": "Recognition",
  "levelProgress.expression": "Expression",
  "levelProgress.application": "Application",
  "levelProgress.mastery": "Mastery",
  "levelProgress.completeUnderstanding": "Complete understanding achieved",
  // Pagination Controls
  "pagination.showing": "Showing",
  "pagination.of": "of",

  // Color Palette Demo
  "colorDemo.title": "Segmented Progress Bar - Color Palette",
  "colorDemo.completed": "Completed",
  "colorDemo.completedDescription": "Successfully completed atoms",
  "colorDemo.completedUsage": "Atoms that have been completed successfully",
  "colorDemo.active": "Active",
  "colorDemo.activeDescription": "Currently active atom",
  "colorDemo.activeUsage":
    "The atom currently being worked on (with pulse animation)",
  "colorDemo.skippedFailed": "Skipped/Failed",
  "colorDemo.skippedFailedDescription": "Skipped or failed atoms",
  "colorDemo.skippedFailedUsage": "Atoms that were skipped or failed",
  "colorDemo.pending": "Pending",
  "colorDemo.pendingDescription": "Not yet attempted",
  "colorDemo.pendingUsage": "Atoms that have not been attempted yet",
  "colorDemo.tailwind": "Tailwind",
  "colorDemo.hex": "Hex",
  "colorDemo.usage": "Usage",
  "colorDemo.livePreview": "Live Preview",
  "colorDemo.progressCounter": "Progress Counter",
  "colorDemo.progressCounterDescription":
    'Shows "3 / 5" because we\'re currently on atom 3 of 5 total atoms, regardless of completion status. Counter updates immediately when moving to the next atom.',
  "colorDemo.accessibilityNotes": "Accessibility Notes",
  "colorDemo.wcagCompliant": "All colors meet WCAG AA contrast requirements",
  "colorDemo.ringEffects": "Ring effects provide additional visual distinction",
  "colorDemo.smoothTransitions": "Smooth transitions enhance user experience",
  "colorDemo.colorblindFriendly": "Color palette is colorblind-friendly",
  // Atom Card
'atomCard.reviewed': 'Reviewed',
'atomCard.editAtom': 'Edit atom',
'atomCard.archiveAtom': 'Archive atom',
'atomCard.deleteAtom': 'Delete atom',

// Settings Messages
'settings.noChangesToSave': 'No changes to save',
'settings.languageUpdated': 'Language updated successfully!',
'settings.errorSaving': 'Error saving settings!',
'settings.saving': 'Saving...',


};
