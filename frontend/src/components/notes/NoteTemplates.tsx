"use client";

import { useState } from 'react';
import { 
  FileText, BookOpen, Lightbulb, Target, 
  Brain, Calendar, CheckSquare, Plus,
  Copy, Edit, Trash, Download, Upload
} from 'lucide-react';

interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  category: 'academic' | 'research' | 'meeting' | 'personal' | 'project';
  content: string;
  tags: string[];
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  color: string;
  isCustom?: boolean;
}

interface NoteTemplatesProps {
  onSelectTemplate: (template: NoteTemplate) => void;
  onCreateCustomTemplate?: (template: Omit<NoteTemplate, 'id'>) => void;
  className?: string;
}

const defaultTemplates: NoteTemplate[] = [
  {
    id: 'cornell-notes',
    name: 'Cornell Notes',
    description: 'Structured note-taking with cues, notes, and summary sections',
    category: 'academic',
    content: `# Cornell Notes - [Topic]

## Cues & Questions
- Key questions to ask
- Important concepts to remember
- Review prompts

## Notes
[Main content area for detailed notes]

### Key Points:
- 
- 
- 

### Details:
[Detailed explanations, examples, formulas]

## Summary
[Brief summary of main concepts and takeaways]

---
**Date:** ${new Date().toLocaleDateString()}
**Source:** [Book/Lecture/Article]`,
    tags: ['academic', 'structured', 'review'],
    icon: BookOpen,
    color: 'bg-blue-100 text-blue-800 border-blue-200'
  },
  {
    id: 'concept-map',
    name: 'Concept Mapping',
    description: 'Visual representation of relationships between concepts',
    category: 'academic',
    content: `# Concept Map - [Main Topic]

## Central Concept
**[Main Concept]**

## Related Concepts
### Primary Connections
- **[Concept 1]** → [Relationship] → **[Main Concept]**
- **[Concept 2]** → [Relationship] → **[Main Concept]**
- **[Concept 3]** → [Relationship] → **[Main Concept]**

### Secondary Connections
- [Concept 1] ↔ [Concept 2]: [How they relate]
- [Concept 2] ↔ [Concept 3]: [How they relate]

## Hierarchical Structure
1. **Level 1:** [Broad category]
   - **Level 2:** [Subcategory]
     - **Level 3:** [Specific examples]

## Cross-Links
- [Unexpected connections between different branches]

---
**Key Insights:**
- 
- 
- `,
    tags: ['visual', 'connections', 'hierarchy'],
    icon: Brain,
    color: 'bg-purple-100 text-purple-800 border-purple-200'
  },
  {
    id: 'research-notes',
    name: 'Research Notes',
    description: 'Systematic approach for research and literature review',
    category: 'research',
    content: `# Research Notes - [Topic/Paper Title]

## Source Information
- **Author(s):** 
- **Title:** 
- **Publication:** 
- **Year:** 
- **DOI/URL:** 

## Research Question/Hypothesis
[What question is this research addressing?]

## Methodology
- **Study Type:** 
- **Sample Size:** 
- **Methods:** 
- **Tools/Instruments:** 

## Key Findings
### Main Results
1. 
2. 
3. 

### Supporting Evidence
- 
- 
- 

## Critical Analysis
### Strengths
- 
- 

### Limitations
- 
- 

### Implications
- **Theoretical:** 
- **Practical:** 
- **Future Research:** 

## Personal Reflections
[Your thoughts, questions, and connections to other work]

## Quotable Excerpts
> "[Important quote with page number]"

> "[Another significant quote]"

---
**Relevance to my work:** 
**Follow-up actions:** `,
    tags: ['research', 'analysis', 'academic'],
    icon: Target,
    color: 'bg-green-100 text-green-800 border-green-200'
  },
  {
    id: 'meeting-notes',
    name: 'Meeting Notes',
    description: 'Structured format for capturing meeting discussions and action items',
    category: 'meeting',
    content: `# Meeting Notes - [Meeting Title]

## Meeting Details
- **Date:** ${new Date().toLocaleDateString()}
- **Time:** 
- **Duration:** 
- **Location/Platform:** 
- **Attendees:** 
- **Meeting Type:** [Regular/Ad-hoc/Project/Review]

## Agenda
1. 
2. 
3. 

## Discussion Points
### Topic 1: [Title]
- **Discussion:** 
- **Key Points:** 
- **Decisions Made:** 

### Topic 2: [Title]
- **Discussion:** 
- **Key Points:** 
- **Decisions Made:** 

## Action Items
| Task | Assigned To | Due Date | Priority | Status |
|------|-------------|----------|----------|--------|
|      |             |          |          |        |
|      |             |          |          |        |

## Decisions Made
1. 
2. 
3. 

## Next Steps
- 
- 
- 

## Follow-up Required
- [ ] Send meeting summary to [recipients]
- [ ] Schedule follow-up meeting for [date]
- [ ] Update project documentation

---
**Next Meeting:** [Date/Time]
**Parking Lot Items:** [Items to discuss later]`,
    tags: ['meeting', 'action-items', 'collaboration'],
    icon: Calendar,
    color: 'bg-orange-100 text-orange-800 border-orange-200'
  },
  {
    id: 'learning-journal',
    name: 'Learning Journal',
    description: 'Reflective learning with what you learned, how, and next steps',
    category: 'personal',
    content: `# Learning Journal - [Date]

## Today's Learning Focus
**Topic:** 
**Learning Goal:** 

## What I Learned
### New Concepts
1. **[Concept]:** [Brief explanation]
2. **[Concept]:** [Brief explanation]
3. **[Concept]:** [Brief explanation]

### Key Insights
- 
- 
- 

### Connections Made
- How this relates to [previous knowledge]:
- Links to [other subjects/areas]:
- Real-world applications:

## How I Learned
### Methods Used
- [ ] Reading
- [ ] Videos
- [ ] Practice exercises
- [ ] Discussion/Teaching others
- [ ] Hands-on experimentation
- [ ] Other: 

### Most Effective Method
[Which method worked best and why?]

## Challenges Encountered
### Difficulties
1. 
2. 
3. 

### How I Overcame Them
- 
- 
- 

## Questions for Further Exploration
1. 
2. 
3. 

## Next Learning Steps
### Tomorrow's Goals
- [ ] 
- [ ] 
- [ ] 

### Resources to Explore
- 
- 
- 

## Reflection
### What Went Well
- 
- 

### What Could Be Improved
- 
- 

### Confidence Level
[1-10 scale] in understanding today's material: ___/10

---
**Learning Streak:** [X days]
**Total Study Time:** [X hours]`,
    tags: ['reflection', 'personal-growth', 'metacognition'],
    icon: Lightbulb,
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200'
  },
  {
    id: 'project-planning',
    name: 'Project Planning',
    description: 'Comprehensive project planning and tracking template',
    category: 'project',
    content: `# Project Planning - [Project Name]

## Project Overview
- **Project Name:** 
- **Start Date:** 
- **Target Completion:** 
- **Project Manager:** 
- **Stakeholders:** 

## Objectives
### Primary Goal
[Main objective of the project]

### Success Criteria
1. 
2. 
3. 

### Key Performance Indicators (KPIs)
- 
- 
- 

## Scope
### In Scope
- 
- 
- 

### Out of Scope
- 
- 
- 

## Timeline & Milestones
| Phase | Description | Start Date | End Date | Status |
|-------|-------------|------------|----------|--------|
| 1     |             |            |          |        |
| 2     |             |            |          |        |
| 3     |             |            |          |        |

## Resources Required
### Team Members
- **[Role]:** [Name] - [Responsibilities]
- **[Role]:** [Name] - [Responsibilities]

### Budget
- **Total Budget:** 
- **Budget Breakdown:**
  - Personnel: 
  - Equipment: 
  - Other: 

### Tools & Technology
- 
- 
- 

## Risk Assessment
| Risk | Probability | Impact | Mitigation Strategy |
|------|-------------|--------|-------------------|
|      | H/M/L       | H/M/L  |                   |
|      | H/M/L       | H/M/L  |                   |

## Communication Plan
- **Status Updates:** [Frequency and format]
- **Stakeholder Meetings:** [Schedule]
- **Reporting:** [Who, what, when]

---
**Last Updated:** ${new Date().toLocaleDateString()}
**Project Status:** [Planning/In Progress/On Hold/Completed]`,
    tags: ['project', 'planning', 'management'],
    icon: CheckSquare,
    color: 'bg-indigo-100 text-indigo-800 border-indigo-200'
  }
];

export default function NoteTemplates({
  onSelectTemplate,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onCreateCustomTemplate,
  className = ""
}: NoteTemplatesProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [customTemplates, setCustomTemplates] = useState<NoteTemplate[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [showCreateForm, setShowCreateForm] = useState(false);

  const categories = [
    { key: 'all', label: 'All Templates', count: defaultTemplates.length + customTemplates.length },
    { key: 'academic', label: 'Academic', count: defaultTemplates.filter(t => t.category === 'academic').length },
    { key: 'research', label: 'Research', count: defaultTemplates.filter(t => t.category === 'research').length },
    { key: 'meeting', label: 'Meeting', count: defaultTemplates.filter(t => t.category === 'meeting').length },
    { key: 'personal', label: 'Personal', count: defaultTemplates.filter(t => t.category === 'personal').length },
    { key: 'project', label: 'Project', count: defaultTemplates.filter(t => t.category === 'project').length }
  ];

  const allTemplates = [...defaultTemplates, ...customTemplates];
  const filteredTemplates = selectedCategory === 'all' 
    ? allTemplates 
    : allTemplates.filter(template => template.category === selectedCategory);

  const handleUseTemplate = (template: NoteTemplate) => {
    onSelectTemplate(template);
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-green-600" />
            <h3 className="text-lg font-semibold text-gray-800">Note Templates</h3>
          </div>
          
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center space-x-1 px-3 py-1.5 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            <Plus className="w-4 h-4" />
            <span>Create Template</span>
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 mb-4">
          {categories.map(category => (
            <button
              key={category.key}
              onClick={() => setSelectedCategory(category.key)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                selectedCategory === category.key
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
              }`}
            >
              {category.label}
              <span className="ml-1 text-xs opacity-75">({category.count})</span>
            </button>
          ))}
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTemplates.map(template => (
            <div
              key={template.id}
              className={`p-4 border rounded-lg hover:shadow-md transition-all cursor-pointer ${template.color}`}
              onClick={() => handleUseTemplate(template)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <template.icon className="w-5 h-5" />
                  <h4 className="font-medium">{template.name}</h4>
                </div>
                
                {template.isCustom && (
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // Handle edit
                      }}
                      className="p-1 hover:bg-white hover:bg-opacity-50 rounded"
                    >
                      <Edit className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // Handle delete
                      }}
                      className="p-1 hover:bg-white hover:bg-opacity-50 rounded"
                    >
                      <Trash className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
              
              <p className="text-sm opacity-90 mb-3">{template.description}</p>
              
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap gap-1">
                  {template.tags.slice(0, 3).map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 text-xs bg-white bg-opacity-50 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                  {template.tags.length > 3 && (
                    <span className="px-2 py-0.5 text-xs bg-white bg-opacity-50 rounded-full">
                      +{template.tags.length - 3}
                    </span>
                  )}
                </div>
                
                <button className="flex items-center space-x-1 px-2 py-1 text-xs bg-white bg-opacity-75 hover:bg-opacity-100 rounded-md transition-colors">
                  <Copy className="w-3 h-3" />
                  <span>Use Template</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {filteredTemplates.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No templates found in this category</p>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">
            {filteredTemplates.length} template{filteredTemplates.length !== 1 ? 's' : ''} available
          </span>
          
          <div className="flex items-center space-x-2">
            <button className="flex items-center space-x-1 text-blue-600 hover:text-blue-700">
              <Download className="w-3 h-3" />
              <span>Export Templates</span>
            </button>
            <button className="flex items-center space-x-1 text-blue-600 hover:text-blue-700">
              <Upload className="w-3 h-3" />
              <span>Import Templates</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
