export default function LearningActivitySection() {
  return (
    <div className="mt-8">
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
        <div className="p-6 border-b border-[var(--border)]">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Learning Activity</h3>
              <p className="text-sm text-[var(--foreground-secondary)] mt-1">
                167 study sessions in the last year
              </p>
            </div>
            <button className="text-[var(--primary)] hover:text-[var(--primary-hover)] text-sm font-medium">
              Activity Settings
            </button>
          </div>
        </div>
        <div className="p-6">
          <div className="overflow-x-auto">
            {/* Month labels */}
            <div className="flex mb-2 text-xs text-[var(--foreground-secondary)]">
              <div className="w-8"></div> {/* Space for day labels */}
              {['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May'].map((month) => (
                <div key={month} className="flex-1 text-center min-w-[52px]">
                  {month}
                </div>
              ))}
            </div>

            {/* Contribution grid */}
            <div className="flex">
              {/* Day labels */}
              <div className="flex flex-col text-xs text-[var(--foreground-secondary)] mr-2">
                <div className="h-3 mb-1"></div> {/* Spacer for alignment */}
                <div className="h-3 mb-1">Mon</div>
                <div className="h-3 mb-1"></div>
                <div className="h-3 mb-1">Wed</div>
                <div className="h-3 mb-1"></div>
                <div className="h-3 mb-1">Fri</div>
                <div className="h-3 mb-1"></div>
              </div>

              {/* Grid of contribution squares */}
              <div className="flex-1 grid grid-cols-53 gap-1">
                {(() => {
                  const squares = [];
                  // Use a seed-based approach for consistent rendering
                  const seedData = [0.1, 0.3, 0.7, 0.9, 0.2, 0.5, 0.8, 0.0, 0.4, 0.6];
                  
                  for (let week = 0; week < 53; week++) {
                    for (let day = 0; day < 7; day++) {
                      const seedIndex = (week * 7 + day) % seedData.length;
                      const activity = seedData[seedIndex];
                      let bgColor = 'bg-[var(--muted-light)]'; // No activity

                      if (activity > 0.8) {
                        bgColor = 'bg-[var(--primary)]'; // High activity
                      } else if (activity > 0.6) {
                        bgColor = 'bg-purple-500'; // Medium-high activity
                      } else if (activity > 0.4) {
                        bgColor = 'bg-purple-400'; // Medium activity
                      } else if (activity > 0.2) {
                        bgColor = 'bg-purple-300'; // Low activity
                      }

                      const studySessions = Math.floor(activity * 8); // 0-8 sessions per day
                      const tooltipText = studySessions === 0 ? 'No study sessions on this day' :
                                        studySessions === 1 ? '1 study session on this day' :
                                        `${studySessions} study sessions on this day`;

                      squares.push(
                        <div
                          key={`${week}-${day}`}
                          className={`w-3 h-3 rounded-sm ${bgColor} hover:ring-1 hover:ring-[var(--primary)] transition-all cursor-pointer`}
                          title={tooltipText}
                        />
                      );
                    }
                  }
                  return squares;
                })()}
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-between mt-4 text-xs text-[var(--foreground-secondary)]">
              <span>Learn how we track study sessions</span>
              <div className="flex items-center space-x-2">
                <span>Less</span>
                <div className="flex space-x-1">
                  <div className="w-3 h-3 bg-[var(--muted-light)] rounded-sm"></div>
                  <div className="w-3 h-3 bg-purple-300 rounded-sm"></div>
                  <div className="w-3 h-3 bg-purple-400 rounded-sm"></div>
                  <div className="w-3 h-3 bg-purple-500 rounded-sm"></div>
                  <div className="w-3 h-3 bg-[var(--primary)] rounded-sm"></div>
                </div>
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
