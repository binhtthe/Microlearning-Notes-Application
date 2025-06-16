Question: Ok I understand, so after level 1 is completed, NextLevel1ReviewDate will be updated, NextReviewDate will not be updated

So the next day, the day after,... the user has to take out the atom that they need to review, as you told me, Query database: Only use NextReviewDate, then Determine the level to review: Use NextLevel1ReviewDate, NextLevel2ReviewDate, NextLevel3ReviewDate in sequential order. However, after the user completed level 1, NextReviewDate has not been updated anymore, so how will the database be queried?

Answer:
You have discovered a **serious problem** in the current design! This is a very important **logic bug**.

## **Problem:**

1. **Query database** using `NextReviewDate` to get atoms

2. **After Level 1 is completed:** Only update `NextLevel1ReviewDate`, DO NOT update `NextReviewDate`
3. **Result:** Atoms will **NEVER** be queried again because `NextReviewDate` will retain the old value!

## **Problem illustration:**

```
Initial Atom X:
- NextReviewDate: "2025-06-16" (today)
- NextLevel1ReviewDate: null

After completing Level 1:
- NextReviewDate: "2025-06-16" (NO CHANGE!) ❌
- NextLevel1ReviewDate: "2025-06-18" (2 days later)

On 2025-06-18 when querying:
- Query: NextReviewDate <= "2025-06-18"
- Atom X has NextReviewDate = "2025-06-16" < "2025-06-18" ✅
- But GetDueLevelForAtom() logic will check NextLevel1ReviewDate = "2025-06-18"
- Result: Atom is queried but logic says review date is not yet! 🤔
```

## **Possible solutions:**

### **Method 1: Update both NextReviewDate (Simplest)**
```csharp
// In UpdateAtomLevel1StatusAsync()
var updateExpression = "SET Level1Status = :status, NextLevel1ReviewDate = :nextDate, NextReviewDate = :nextDate, LastLevel1Date = :lastDate, ..."
```

### **Method 2: Fix query logic (More complex)**
```csharp
// Query with multiple conditions
KeyConditionExpression = "UserId = :userId AND (NextReviewDate <= :today OR NextLevel1ReviewDate <= :today OR NextLevel2ReviewDate <= :today OR NextLevel3ReviewDate <= :today)"
```

### **Method 3: Use separate GSI for each level**
- Create GSI: `UserLevel1ReviewDateIndex`
- Create GSI: `UserLevel2ReviewDateIndex`
- Create GSI: `UserLevel3ReviewDateIndex`

### **Method 4: Hybrid approach (Recommended)**
```csharp
// Update NextReviewDate = earliest review date among all levels
var earliestReviewDate = new[] { 
nextLevel1Date, nextLevel2Date, nextLevel3Date
}.Where(d => !string.IsNullOrEmpty(d)) 
.Min();

// Update both NextReviewDate (for query) and specific level date
updateExpression = "SET NextReviewDate = :earliestDate, NextLevel1ReviewDate = :level1Date, ..."
```

## **Recommended Solution:**

**I recommend using Method 4** - update `NextReviewDate` = earliest review date in levels:

```csharp
private string CalculateEarliestReviewDate(ReviewAtom atom, int completedLevel, string newLevelReviewDate)
{ 
var reviewDates = new List<string>(); 

// Add dates from all levels 
if (!string.IsNullOrEmpty(atom.NextLevel1ReviewDate)) reviewDates.Add(atom.NextLevel1ReviewDate); 
if (!string.IsNullOrEmpty(atom.NextLevel2ReviewDate)) reviewDates.Add(atom.NextLevel2ReviewDate);

if (!string.IsNullOrEmpty(atom.NextLevel3ReviewDate)) reviewDates.Add(atom.NextLevel3ReviewDate);

// Add the new review date for completed level
reviewDates.Add(newLevelReviewDate);

// Return earliest date
return reviewDates.Where(d => DateTime.TryParse(d, out _))
.OrderBy(d => DateTime.Parse(d))
.FirstOrDefault() ?? newLevelReviewDate;
}
```

**Reason:** Maintains compatibility with current GSI and ensures atoms are queried at the correct time for any level review.