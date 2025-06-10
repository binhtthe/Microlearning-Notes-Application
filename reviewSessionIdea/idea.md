- **Level 1 (Interactive Flashcards)**: Usually multiple choice or true/false questions, easy to assess with binary results (true or false). This helps users quickly achieve 100% accuracy if they remember keywords or key ideas, but does not guarantee deep understanding.

- **Level 2 (Rephrasing Feedback)** and **Level 3 (Real-life Application Scenarios)**: Because they depend on open-ended answers or real-life applications, assessment needs to be based on natural language processing (NLP) or syntax analysis (for code). This is more complicated because the answer is not simply true/false but needs to be assessed according to the level of accuracy, thereby determining the state of memorization and scheduling review.

Below, I'll help you identify all the possible scenarios for each level, how to assess them, and how to use the results to determine retention status and schedule your next review.

---

### Overview of Assessment and Retention Status
- **Goal**: Assess whether the user has memorized and understood the atoms at each level, and determine a review schedule based on performance.

**Retention Status** (for each atom):

**Not Remembered**: The user answered incorrectly or did not meet the minimum requirements.

**Remembering**: The user answered partially correctly or met the basic requirements, but was not solid.

**Mastered**: The user completed all 3 levels with high accuracy.

**Review Schedule**:

Based on a spaced repetition algorithm, such as SM2 (used in Anki), to calculate the next review period.

- If the user answers incorrectly or only partially correctly, the atom will be added to the review schedule earlier (e.g. 1 day later). If the answer is completely correct, the review period will be longer (e.g. 3 days, 7 days, 14 days).

---

### Possible scenarios and how to handle them

#### Level 1: Interactive Flashcard (Basic Recognition)
- **Characteristics**: Multiple choice or true/false questions, binary evaluation (100% correct or false).

- **Possible scenarios**:
1. **Correct answer 100%**:
- **Status**: Remembering.

- **Action**: Unlock Level 2. Schedule review in 1-3 days (depending on the algorithm).

- **Reason**: The user recognizes the content, but needs to be tested at a higher level to confirm understanding.
2. **Incorrect Answer**:

- **Status**: Don't remember.

- **Action**: Add atom to "to review" list. Schedule a review soon (after 1 hour or 1 day). Provide hints (e.g., key words).

- **Reason**: Basic level error indicates that the user has not grasped the key words or main idea.

- **Evaluation**:
- Compare the answer with the correct answer (exact string).

- For example, if the question is "Which function prints data in Python?" and the correct answer is print(), then just check userAnswer === "print()".

- **Programming**:

javascript
function evaluateLevel1(atomId, userAnswer) {
let atom = atoms.find(a => a.id === atomId);
if (userAnswer === atom.correctAnswer) {
atom.level1Status = "ongoing";
atom.correctCount++;
scheduleReview(atomId, calculateNextInterval(atom.correctCount)); // Example: 1 day
if (atom.correctCount >= 1) unlockLevel(atomId, 2); // Unlock level 2
return { correct: true, feedback: "Great! You got it right." };
} else {
atom.level1Status = "not-remembered";
atom.correctCount = 0;
scheduleReview(atomId, 1); // Review in 1 day
return { correct: false, feedback: `Wrong! The correct answer is ${atom.correctAnswer}.` };
}

}

#### Level 2: Paraphrase feedback (Understanding and interpreting)
- **Characteristics**: Ask the user to paraphrase the atom content in their own words. Evaluate based on the accuracy of the answer (using NLP or keywords).
- **Possible scenarios**:
1. **Completely correct answer (≥ 80% correct keywords)**:
- **Status**: Remembering (higher than Level 1).
- **Action**: Unlock Level 3. Schedule a review in 3-7 days.
- **Reason**: The user understands the content and can paraphrase, but needs to check the applicability.
- **Example**: Atom is "The print() function prints data to the screen". Answer: "The print() function is used to display information to the console" → Correct (contains the keywords "print", "display", "console").
2. **Partially correct answer (50-80% of keywords)**:
- **Status**: Remembering (but not yet solid).
- **Action**: Request to try again or provide suggestions. Schedule an earlier review (1-2 days).
- **Reason**: The user partially understands but needs further reinforcement.
- **Example**: Answer: "The print() function prints data" → Missing information about "screen" or "console".
3. **Incorrect answer (< 50% of keywords or irrelevant)**:
- **Status**: Not remembered yet.
- **Action**: Add atom to the "to review" list. Schedule a review immediately (after 1 hour or 1 day). Provide detailed feedback.
- **Reason**: The user does not grasp the main idea of ​​the atom.
- **Example**: The answer: "The print() function to input data" → Completely wrong.
- **Evaluation method**:
- **Simple method**: Count the number of correct keywords in the answer
(eg: "print", "in", "screen"). Calculate the percentage of total keywords.

- **Advanced method**: Use NLP library (like natural in Node.js or API like Google Cloud NLP) to analyze semantics.

- Formula to calculate score:

score = (number of correct keywords / total number of keywords) * 100
if (score >= 80) → Completely correct
else if (score >= 50) → Partially correct
else → False

- **Programming**:

javascript
function evaluateLevel2(atomId, userAnswer) {
let atom = atoms.find(a => a.id === atomId);
let keywords = atom.keywords; // Example: ["print", "output", "screen"]
let score = keywords.reduce((acc, keyword) =>
userAnswer.toLowerCase().includes(keyword) ? acc + 1 : acc, 0) / keywords.length * 100;

if (score >= 80) {
atom.level2Status = "ongoing";
atom.level2CorrectCount++;
scheduleReview(atomId, calculateNextInterval(atom.level2CorrectCount, 3)); // Review in 3-7 days
if (atom.level2CorrectCount >= 1) unlockLevel(atomId, 3); // Unlock level 3
return { correct: true, feedback: "Great! You got it right." };
} else if (score >= 50) {
atom.level2Status = "partially-remembered";
scheduleReview(atomId, 1); // Review in 1 day
return { correct: false, feedback: "The answer is partially correct. Please emphasize more about " + missingKeywords(userAnswer, keywords) };
} else {
atom.level2Status = "not-remembered";
scheduleReview(atomId, 0.5); // Review in 12 hours
return { correct: false, feedback: "The answer is not correct. Please review the atom content." };
}
}

#### Level 3: Practical application scenario (Practical application)
- **Characteristics**: Requires users to apply atoms to real-world situations, usually writing code or solving problems. Evaluation is based on the output or correctness of the answer.
- **Possible scenarios**:
1. **Completely correct answer (results match 100% of expectations)**:
- **Status**: Mastered.
- **Action**: Mark atom as "mastered". Schedule a long review (7-14 days).
- **Reason**: User not only remembers and understands but also knows how to apply in practice.
- **Example**: Requirement: "Write code to print 'Hello, World!'". Answer: print("Hello, World!") → Correct result.
2. **Partially correct answer (results are close, e.g. logically correct but syntactically incorrect)**:
- **Status**: Remembering (but not yet mastered).
- **Action**: Request to try again, provide detailed feedback (e.g. syntax error). Schedule a review in 2-3 days.

- **Reason**: User understands the idea but needs to improve the application skills.

- **Example**: Answer: print(Hello, World!) → Missing quotation marks.

3. **Incorrect answer (irrelevant or illogical result)**:

- **Status**: Don't remember.

- **Action**: Add atom to "need review" list. Schedule a review early (1 day). Provide hints or sample answers.

- **Reason**: User doesn't understand how to apply atom yet.

- **Example**: Answer: input("Hello, World!") → Incorrect function.

- **Evaluation**:

- **If it's code**: Run the code in a sandbox (e.g. pyodide) and compare the output to the expected result.

- **If it's text answer**: Use NLP or keywords to evaluate the accuracy.
- Scoring formula (for code):

if (output === expectedOutput) → Completely correct
else if (output is partially similar, for example: correct content but wrong format) → Partially correct
else → Incorrect

- **Programming**:

javascript
async function evaluateLevel3(atomId, userCode) {
let atom = atoms.find(a => a.id === atomId);
let expectedOutput = atom.expectedOutput; // Example: "Hello, World!"
let result = await runPythonCode(userCode); // Run in sandbox

if (result.output === expectedOutput) {
atom.level3Status = "mastered";
scheduleReview(atomId, calculateNextInterval(1, 7)); // Review after 7-14 days
markAtomAsMastered(atomId);
return { correct: true, feedback: "Excellent! You applied the knowledge correctly." };
} else if (isPartiallyCorrect(result.output, expectedOutput)) {
atom.level3Status = "partially-remembered";
scheduleReview(atomId, 2); // Review in 2 days
return { correct: false, feedback: `Almost correct! Check the syntax: ${result.error || result.output}` };
} else {
atom.level3Status = "not-remembered";
scheduleReview(atomId, 1); // Review in 1 day
return { correct: false, feedback: `Wrong! Review how to use ${atom.keyword}.` };
}

}

---

### Spaced repetition algorithm
To schedule your review, you can use the SM2 algorithm (from Anki) with the following rules:

- **First correct answer**: Review in 1 day.

- **Second correct answer**: Review in 3 days.

- **Third or more correct answers**: Multiply the time interval by 2 (e.g. 6 days, 12 days, 24 days).

- **Incorrect answer**: Reset to 1 day or 12 hours (depending on the level).

- **Pseudocode**:

javascript
function calculateNextInterval(correctCount, baseDays = 1) {

if (correctCount === 0) return 0.5; // 12 hours if incorrect

if (correctCount === 1) return baseDays; // 1 day for level 1, 3 days for level 2, 7 days for level 3
return baseDays * Math.pow(2, correctCount - 1); // Double each time correct
}

---

### Summary of cases and actions
| **Level** | **Case** | **Status** | **Action** | **Review Schedule** |
|------------|----------------|----------------|-----------------|-----------------|
| **Level 1** | Correct 100% | Remembering | Unlocking Level 2 | 1-3 days |
| | Incorrect | Not remembered | Review, providing hints | 12 hours - 1 day |
| **Level 2** | Correct ≥ 80% | Remembering | Unlocking Level 3 | 3-7 days |
| | Correct 50-80% | Remembering (not yet solid) | Retry, provide hints | 1-2 days |
| | Incorrect < 50% | Not yet mastered | Review, provide feedback | 12 hours - 1 day |
| **Level 3** | 100% correct | Mastered | Marked mastered | 7-14 days |
| | Partially correct | Remembering (not yet solid) | Retry, provide feedback | 2-3 days |
| | Incorrect | Not yet mastered | Review, provide hints | 1 day |

---

### Additional implementation suggestions
- **Database**:
- Save atom status: { atomId, level1Status, level2Status, level3Status, correctCount, nextReviewTime }.
- Save answer history: { atomId, level, userAnswer, score, timestamp }.
- **NLP for Level 2 & 3**:
- If you don't use a complex NLP library, you can use regex or keyword list to evaluate.
- Example: /(print|output|screen)/gi.test(userAnswer).
- **Sandbox for Level 3**:
- Use pyodide (web) or eval in a safe environment to run Python code.
- **Interface**:
- Show learning progress with charts (I can create more Chart.js if you need).
- Notification when completing a level: "Congratulations! You have mastered this atom!".
- **Gamification**:
- Add badges for each completed level.
- Cumulative points: +10 points (Level 1), +20 points (Level 2), +30 points (Level 3).

---

### Conclusion
Your 3-tier system is a great approach to ensuring that users not only retain, but also understand and apply knowledge. With Level 1, the assessment is simple right/wrong, but Levels 2 and 3 require more sophisticated assessment (keyword-based or NLP). The above scenarios cover all possible scenarios, and the spaced repetition algorithm will help optimize the review schedule.