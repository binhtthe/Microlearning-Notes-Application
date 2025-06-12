You make a very important point: if on the second review, the user is randomly given the **same True/False** question they answered the first time (and have seen the correct answer after failing Level 2), they may choose the correct answer based on short-term memory of the previous question, rather than because they actually understood or remembered the atom content. This reduces learning effectiveness, especially when your goal is to ensure users **deep understanding and retention** by completing all 3 levels.

Based on this scenario, you decide to **create new questions for each review**, rather than using a fixed set of questions and randomizing them. This is a reasonable choice to increase challenge, variety, and ensure users actually recognize the atom content. Below, I will analyze the reasons for this decision, provide a detailed implementation solution for generating new questions each review session, and suggest how to handle your specific situation.

---

### Why is creating new questions a good choice?

1. **Avoid short-term memory**:

- As you pointed out, if you repeat an old question (like a True/False question that has already been answered), users may remember the answer from the previous time without understanding it deeply. Creating new questions forces them to process the atom content in a different way, reinforcing long-term memory.

2. **Increase variety and interest**:

- New questions each review helps the learning experience not be boring, especially when users review multiple times (like with 15 atoms).

- Different question types (multiple choice, fill-in-the-blank, etc.) test understanding from different angles, providing more comprehensive reinforcement.

3. **Better Prepare for Level 2**:

- Since users do not pass Level 2 (Expressive Response), the new Level 1 question can be designed to emphasize the key word (like `print()`, "print data") in a different way, making them more prepared when they try Level 2 again.

4. **Fit for Spaced Repetition**:

- Creating new questions supports the goal of spaced repetition: testing and reinforcing memory at different times with different stimuli, rather than repeating the same stimulus.

---

### Implementation: Create new questions for each review session

To implement the **create new questions for each review session** approach, you need an automated question generation system based on atom content, ensuring quality, level-appropriate, and diverse questions. Here is a detailed solution, focusing on **Level 1 (Recognition)** for a specific situation, and extending to **Level 2** and **Level 3**.

#### 1. Designing Question Templates
- **Idea**: Use question templates for each type (multiple choice, true/false, fill in, etc.) and fill in the content from the atom. Each time you review, the system randomly selects a template and creates a new question by changing the wording, structure, or context.
- **Question formats for Level 1** (based on atom: "The `print()` function in Python is used to print data to the screen"):
- **True/False**:
- Template: "The function [function name] in [language] is used to [function]. True/False?"
- Example: "The `print()` function in Python is used to display data to the console. True/False?" (True)
- **Multiple choice**:
- Sample: "Which [function/thing] in [language] is used to [function]?"
- Example: "Which function in Python displays data to the console?"
- Choices: `print()`, `input()`, `len()`, `write()`
- **Fill in the blank**:
- Sample: "[Language] uses the ______ function to [function]."
- Example: "Python uses the ______ function to print data to the screen." (Choices: `print()`, `input()`, `len()`)
- **Matching**:
- Sample: "Match [function name] with its function."
- Example: `print()` → "Print data to screen", `input()` → "Enter data from user"
- **Flashcard**:
- Template: Front: "[Which function/What] does [function]?"; Back: "[Answer]"
- Example: Front: "Which function prints data in Python?"; Back: `print()`

- **Level 2 Template**:
- Open-ended template: "Explain the [function] of [function name] in [language]."
- Multiple-choice template: "Choose the correct description of [function name]:"
- Example: "Explain the function of `print()` in Python."

- **Level 3 Template**:
- Code template: "Write [language] code that performs [function] with [random scenario]."
- Scenario template: "Choose a piece of code that performs [function] in [situation]."

- Example: "Write a Python code that prints 'Test!'."

#### 2. Question generation algorithm
- **Step 1: Atom analysis**:
- Extract the main keyword from the atom (e.g. `print`, "print data", "screen").
- Extract the context (language: Python; function: print data).
- Get a list of incorrect keywords (distractors) from other atoms or a fixed list (e.g. `input()`, `len()`, `write()`).

- **Step 2: Random sampling**:
- Randomly select a question type from the list (multiple choice, true/false, fill in, etc.).
- Make sure not to repeat the question type from the previous review session (based on history).

- **Step 3: Create a Question**:
- Fill in the template with keywords and context.
- Change the wording or structure to increase variety (e.g. replace "screen" with "console", "print data" with "display").

- **Sample Code**:
```javascript
function generateQuestion(atom, level, userProgress) { 
let keywords = extractKeywords(atom.text); // For example: ["print", "output", "screen"] 
let distractors = getDistractors(atom); // For example: ["input()", "len()", "write()"] 
let atomProgress = userProgress.atomProgress.find(ap => ap.atomId === atom.id); 
let lastQuestionType = atomProgress[`level${level}`].lastQuestionType || null; null; 

// List of question types for each level 
let questionTypes = { 
1: ["true-false", "multiple-choice", "fill-in-the-blank", "matching", "flashcard"], 
2: ["open-ended", "multiple-choice"], 
3: ["code", "scenario"] 
}; 

// Select random type, avoid last type
let availableTypes = questionTypes[level].filter(type => type !== lastQuestionType);
if (availableTypes.length === 0) availableTypes = questionTypes[level];
let type = availableTypes[Math.floor(Math.random() * availableTypes.length)];

// Generate questions based on level and type
switch (level) {
case 1: // Recognize
if (type === "true-false") {
return {
atomId: atom.id,
level: 1,
type: "true-false",
text: `The ${keywords[0]} function in Python is used to ${getSynonym(keywords[1])} output data to ${getSynonym(keywords[2])}.`,
correctAnswer: true
};
} else if (type === "multiple-choice") { 
return { 
atomId: atom.id, 
level: 1, 
type: "multiple-choice", 
text: `What function in Python is used to ${getSynonym(keywords[1])} output ${getSynonym(keywords[2])}?`, 
options: shuffleArray([keywords[0], ...distractors.slice(0, 3)]), 
correctAnswer: keywords[0] 
}; 
} else if (type === "fill-in-the-blank") { 
return { 
atomId: atom.id, 
level: 1, 
type: "fill-in-the-blank", 
text: `Python uses the ______ function to ${getSynonym(keywords[1])} output ${getSynonym(keywords[2])}.`, 
options: shuffleArray([keywords[0], ...distractors.slice(0, 2)]), 
correctAnswer: keywords[0] 
}; 
} else if (type === "matching") {
return {
atomId: atom.id,
level: 1,
type: "matching",
pairs: shuffleArray([
{ term: keywords[0], description: `${getSynonym(keywords[1])} output ${getSynonym(keywords[2])}` },
{ term: distractors[0], description: "Enter data from user" },
{ term: distractors[1], description: "Count string length" }
]),
correctPairs: { [keywords[0]]: `${getSynonym(keywords[1])} output ${getSynonym(keywords[2])}` }
};
} else { // flashcard
return {
atomId: atom.id,
level: 1,
type: "flashcard",
front: `Which function in Python performs ${getSynonym(keywords[1])} outputting ${getSynonym(keywords[2])}?`,
back: keywords[0]
};
}
case 2: // Expression
if (type === "open-ended") {
return {
atomId: atom.id,
level: 2,
type: "open-ended",
text: `Explain the function ${keywords[0]} in Python.`,
keywords: keywords,
minScore: 80
};
} else { // multiple-choice
return {
atomId: atom.id,
level: 2,
type: "multiple-choice",
text: `Choose the correct description of the ${keywords[0]} function in Python:`,
options: shuffleArray([
`${getSynonym(keywords[1])} outputs ${getSynonym(keywords[2])}`,
`Enter data from the user`,
`Calculate string length`,
`Write data to file`
]),
correctAnswer: `${getSynonym(keywords[1])} outputs ${getSynonym(keywords[2])}`
};
}
case 3: // Application
let randomText = ["Hello!", "Welcome!", "Test!"][Math.floor(Math.random() * 3)];
if (type === "code") { 
return { 
atomId: atom.id, 
level: 3, 
type: "code", 
text: `Write Python code to print '${randomText}'.`, 
expectedOutput: randomText 
}; 
} else { // scenarios 
return { 
atomId: atom.id, 
level: 3, 
type: "scenario", 
text: `Select the code to print '${randomText}':`, 
options: shuffleArray([ 
`print('${randomText}')`, 
`input('${randomText}')`, 
`print(${randomText})`, 
`len('${randomText}')` 
]), 
correctAnswer: `print('${randomText}')` 
}; 
}
}
}

// Support function
function extractKeywords(text) {
// Simulate: Analyze text to get keywords
return ["print", "output", "screen"];
}

function getDistractors(atom) {
// Get the wrong keyword from a fixed list or another atom
return ["input()", "len()", "write()"];
}

function getSynonym(word) {
// List of synonyms
const synonyms = {
output: ["in", "display", "output"],
screen: ["screen", "console", "terminal"]
};
return synonyms[word] ? synonyms[word][Math.floor(Math.random() * synonyms[word].length)] : word;
}

function shuffleArray(array) {
// Shuffle the array to randomize the selection order
return array.sort(() => Math.random() - 0.5);
}
```

#### 3. Handling specific situations
**Situation**: The user answered a **True/False** question at **Level 1** ("The `print()` function in Python is used to print data to the screen. True/False?") and failed **Level 2**. After a few days, they review this atom.

- **Step 1: Check history**:

- Store the type of the asked question:
```javascript
let userProgress = {
userId: 123,
atomProgress: [
{
atomId: 1,
level1: {
status: "completed",
lastQuestionType: "true-false",
lastAnswered: "2025-06-09T14:00:00Z",
correctCount: 1
},
level2: { status: "failed", correctCount: 0 },
level3: { status: "locked" },
nextReviewTime: "2025-06-12T14:40:00Z"
}
]
};
```

- **Step 2: Generate new question for Level 1**:
- Avoid **True/False** format (because it has been used before).
- Example generated question:
```javascript
let newQuestion = generateQuestion(atom, 1, userProgress);
// Example result:
{
atomId: 1,
level: 1,
type: "multiple-choice",
text: "Which function in Python is used to display data to the console?",
options: ["print()", "input()", "len()", "write()"],
correctAnswer: "print()"
}
```

- **Step 3: Evaluate the answer**:
- If the user answers correctly (chooses `print()`):
- Update `correctCount` and `nextReviewTime` (e.g. 3 days later).
- Move to retry **Level 2**.

If the answer is wrong:

Update `nextReviewTime` earlier (1 day).

Generate new questions for **Level 1** in the next review (e.g. **Fill in the blank**).

Evaluation code:
```javascript
function evaluateLevel1(atomId, userAnswer, question, userProgress) {
let atomProgress = userProgress.atomProgress.find(ap => ap.atomId === atomId);

if (userAnswer === question.correctAnswer) {
atomProgress.level1.correctCount++;
atomProgress.level1.status = "completed";
atomProgress.nextReviewTime = new Date(Date.now() + calculateNextInterval(atomProgress.level1.correctCount, 1) * 24 * 60 * 60 * 1000);
atomProgress.level2.status = "unlocked"; // Unlock Level 2
return { correct: true, feedback: "Great! You got it right." };
} else {
atomProgress.level1.correctCount = 0;
atomProgress.level1.status = "not-remembered";
atomProgress.nextReviewTime = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000); // Review in 1 day
return { correct: false, feedback: `Wrong! The correct answer is ${question.correctAnswer}.` };
}
}
```

- **Step 4: Try Level 2 again**:
- Generate a new question, for example:
```javascript
{
atomId: 1,
level: 2,
type: "open-ended",
text: "Explain the function `print()` in Python.",
keywords: ["print", "output", "screen"],
minScore: 80
}
```
- Evaluate using keywords or NLP:
```javascript
function evaluateLevel2(atomId, userAnswer, question, userProgress) {
let atomProgress = userProgress.atomProgress.find(ap => ap.atomId === atomId);
let keywords = question.keywords;
let score = keywords.reduce((acc, keywords) => 
userAnswer.toLowerCase().includes(keyword) ? acc + 1 : acc, 0) / keywords.length * 100; 

if (score >= 80) { 
atomProgress.level2.status = "completed"; 
atomProgress.level2.correctCount++; 
atomProgress.nextReviewTime = new Date(Date.now() + calculateNextInterval(atomProgress.level2.correctCount, 3) * 24 * 60 * 60 * 1000); 
atomProgress.level3.status = "unlocked"; 
return { correct: true, feedback: "Great! You expressed it correctly." }; 
} else { 
atomProgress.level2.status = "failed"; 
atomProgress.nextReviewTime = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000);
return { correct: false, feedback: `The answer is not enough. Please emphasize ${missingKeywords(userAnswer, keywords)}.` };
}
}
```

- **Step 5: Update the review schedule**:

Use spaced repetition algorithm:
```javascript
function calculateNextInterval(correctCount, baseDays) {
if (correctCount === 0) return 0.5; // 12 hours if incorrect
if (correctCount === 1) return baseDays; // 1 day (Level 1), 3 days (Level 2), 7 days (Level 3)
return baseDays * Math.pow(2, correctCount - 1);
}
```

#### 4. Make sure no questions are repeated
- **Save question history**:
- Save the question type and content (or hash of the content) to avoid repetition.
- Example:
```javascript
atomProgress.level1.answeredQuestions.push({
type: newQuestion.type,
text: newQuestion.text,
answeredAt: new Date().toISOString()
});
```
- **Check before generation**:
- If a new question is generated twith previous question (based on text or hash), generate again:
```javascript
function isQuestionUnique(question, answeredQuestions) {
return !answeredQuestions.some(q => q.text === question.text);
}
```

---

### Additional suggestions
1. **Increase diversity with synonyms**:

- Use a synonym list (like `getSynonym` in code) to vary the wording in the question (e.g. "print" → "display", "screen" → "console").

- This keeps the question fresh even when using the same pattern.

2. **Support users if they get it wrong repeatedly**:

- If the user gets Level 1 wrong in a review, provide a hint (e.g. "Keywords starting with P, related to data display").

- Generate simpler questions (like **True/False**) in the next review.

3. **Interface**:
- Display new questions with flashcard or multiple choice interface, with a "Check Answer" button.

- Show progress: "You are reviewing Atom 1, Level 1. New question: Multiple choice."

4. **Progress Visualization**:
- Create a progress chart for 15 atoms:
```chartjs
{
"type": "bar",
"data": {
"labels": ["Atom 1", "Atom 2", "Atom 3", "...", "Atom 15"],
"datasets": [{
"label": "Complete Level",
"data": [2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // Atom 1 is at Level 2, Atom 2 is at Level 1
"backgroundColor": "#4CAF50",
"borderColor": "#388E3C",
"borderWidth": 1
}]
},
"options": {
"scales": {
"y": {
"beginAtZero": true,
"max": 3,
"title": { "display": true, "text": "Completion Level" }
}
}
}
}
```

---

### Conclusion
The decision to **generate new questions for each review session** is very appropriate to avoid users relying on short-term memory and ensure they actually recognize the atom content. In a specific situation, when users review the atom again after a few days, the system will generate a new question for **Level 1** (e.g. multiple choice instead of True/False) to test their recognition, and better prepare them for **Level 2**. The above code provides a complete solution for question generation, assessment, and review schedule management.

If you need more details (like interface code, NLP integration for Level 2, or mock review flow for multiple atoms), let me know! I can also create additional charts or optimize the question generation algorithm if needed.