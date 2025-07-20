interface WelcomeSectionProps {
  userName: string
  isLoadingReviews: boolean
  reviewError: string | null
}

export default function WelcomeSection({ 
  userName, 
  isLoadingReviews, 
  reviewError 
}: WelcomeSectionProps) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold mb-2 text-[var(--foreground)]">
        Good morning, {userName ? userName.split(' ')[0] : 'there'}!
      </h1>
      <p className="text-[var(--foreground-secondary)] text-lg">
        {isLoadingReviews ? (
          'Loading your review schedule...'
        ) : reviewError ? (
          'Having trouble loading your review data.'
        ) : (
          'Great job! You\'re all caught up with your reviews.'
        )}
      </p>
    </div>
  )
}
