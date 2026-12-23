import {
  Badge,
  Button,
  Card,
  Form,
} from 'react-bootstrap';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDown,
  faArrowUp,
  faChevronDown,
  faChevronRight,
  faGripVertical,
  faList,
  faPlus,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';

import ConditionEditor from './ConditionEditor';
import QuestionEditor, {
  type QuestionMappingOption,
} from './QuestionEditor';

import type {
  Condition,
  Question,
  QuestionGroup,
  Section,
  SubmissionField,
  SubmissionMapping,
} from './formBuilder.types';

interface SectionEditorProps {
  formType: string;

  section: Section;
  sectionIndex: number;
  sectionCount: number;

  collapsed: boolean;
  dragged: boolean;
  collapsedQuestions: Set<string>;
  draggedQuestionId: string | null;

  submissionMappings: Partial<
    Record<SubmissionField, SubmissionMapping>
  >;

  getMappingOptions: (question: Question) => QuestionMappingOption[];

  onSetSubmissionMapping: (
    questionId: string,
    field: SubmissionField,
    sourceField: string | undefined,
    checked: boolean
  ) => void;

  onUpdateAnswerDisplay: (
    field: SubmissionField,
    originalAnswer: string,
    displayValue: string
  ) => void;

  getPreviousQuestionGroups: (
    sectionIndex: number,
    questionIndex?: number
  ) => QuestionGroup[];

  getPreviousQuestions: (
    sectionIndex: number,
    questionIndex?: number
  ) => Question[];

  onToggle: () => void;
  onUpdate: (changes: Partial<Section>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onAddQuestion: () => void;

  onToggleQuestion: (questionId: string) => void;
  onUpdateQuestion: (
    questionId: string,
    changes: Partial<Question>
  ) => void;
  onChangeQuestionType: (
    question: Question,
    type: Question['type']
  ) => void;
  onMoveQuestion: (
    questionIndex: number,
    direction: -1 | 1
  ) => void;
  onDeleteQuestion: (questionId: string) => void;

  onSectionDragStart: (
    event: React.DragEvent<HTMLButtonElement>
  ) => void;
  onSectionDragEnd: () => void;
  onSectionDragOver: (
    event: React.DragEvent<HTMLElement>
  ) => void;
  onSectionDrop: (
    event: React.DragEvent<HTMLElement>
  ) => void;

  onQuestionDragStart: (
    event: React.DragEvent<HTMLButtonElement>,
    questionId: string
  ) => void;
  onQuestionDragEnd: () => void;
  onQuestionDragOver: (
    event: React.DragEvent<HTMLElement>
  ) => void;
  onQuestionDrop: (
    event: React.DragEvent<HTMLElement>,
    questionId: string
  ) => void;
}

export default function SectionEditor({
  formType,
  section,
  sectionIndex,
  sectionCount,
  collapsed,
  dragged,
  collapsedQuestions,
  draggedQuestionId,
  submissionMappings,
  getMappingOptions,
  onSetSubmissionMapping,
  onUpdateAnswerDisplay,
  getPreviousQuestionGroups,
  getPreviousQuestions,
  onToggle,
  onUpdate,
  onMove,
  onDelete,
  onAddQuestion,
  onToggleQuestion,
  onUpdateQuestion,
  onChangeQuestionType,
  onMoveQuestion,
  onDeleteQuestion,
  onSectionDragStart,
  onSectionDragEnd,
  onSectionDragOver,
  onSectionDrop,
  onQuestionDragStart,
  onQuestionDragEnd,
  onQuestionDragOver,
  onQuestionDrop,
}: SectionEditorProps) {
  return (
    <Card
      className={`mb-4 shadow-sm ${dragged ? 'opacity-50' : ''}`}
      onDragOver={onSectionDragOver}
      onDrop={onSectionDrop}
    >
      <Card.Header className="bg-light py-3">
        <div className="d-flex justify-content-between align-items-center gap-3">
          <Button
            variant="link"
            className="text-start text-decoration-none text-dark p-0 flex-grow-1"
            onClick={onToggle}
            aria-expanded={!collapsed}
          >
            <FontAwesomeIcon
              icon={collapsed ? faChevronRight : faChevronDown}
              className="me-2"
            />

            <Badge bg="secondary" className="me-2">
              Section {sectionIndex + 1}
            </Badge>

            <strong>{section.title || 'Untitled Section'}</strong>

            <Badge bg="light" text="dark" className="ms-2">
              {section.questions.length}{' '}
              {section.questions.length === 1 ? 'element' : 'elements'}
            </Badge>
          </Button>

          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            <Button
              variant="outline-secondary"
              size="sm"
              draggable
              title="Drag to reorder section"
              aria-label="Drag to reorder section"
              onDragStart={onSectionDragStart}
              onDragEnd={onSectionDragEnd}
              style={{ cursor: 'grab' }}
            >
              <FontAwesomeIcon icon={faGripVertical} />
            </Button>

            <Button
              variant="outline-secondary"
              size="sm"
              title="Move section up"
              aria-label="Move section up"
              disabled={sectionIndex === 0}
              onClick={() => onMove(-1)}
            >
              <FontAwesomeIcon icon={faArrowUp} />
            </Button>

            <Button
              variant="outline-secondary"
              size="sm"
              title="Move section down"
              aria-label="Move section down"
              disabled={sectionIndex === sectionCount - 1}
              onClick={() => onMove(1)}
            >
              <FontAwesomeIcon icon={faArrowDown} />
            </Button>

            <Button
              variant="outline-danger"
              size="sm"
              onClick={onDelete}
              title="Delete section"
              aria-label="Delete section"
            >
              <FontAwesomeIcon icon={faTrash} />
            </Button>
          </div>
        </div>
      </Card.Header>

      {!collapsed && (
        <Card.Body>
          <Form.Group className="mb-3">
            <Form.Label>
              <strong>Section Title</strong>
            </Form.Label>

            <Form.Control
              value={section.title}
              onChange={(event) =>
                onUpdate({ title: event.target.value })
              }
              placeholder="Enter section title"
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>
              <strong>Description / Instructions</strong>
            </Form.Label>

            <Form.Control
              as="textarea"
              rows={2}
              value={section.description}
              onChange={(event) =>
                onUpdate({ description: event.target.value })
              }
              placeholder="Optional instructions displayed to applicants..."
            />
          </Form.Group>

          <ConditionEditor
            condition={section.condition}
            availableGroups={getPreviousQuestionGroups(sectionIndex)}
            onChange={(condition: Condition | undefined) =>
              onUpdate({ condition })
            }
          />

          <hr className="my-4" />

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="mb-0">
              <FontAwesomeIcon icon={faList} className="me-2" />
              Questions and Form Elements
            </h6>

            <Button
              variant="outline-primary"
              size="sm"
              onClick={onAddQuestion}
            >
              <FontAwesomeIcon icon={faPlus} className="me-1" />
              Add Question
            </Button>
          </div>

          {section.questions.length === 0 && (
            <div className="text-center text-muted py-4 border rounded mb-3">
              This section does not have any elements yet.
            </div>
          )}

          {section.questions.map((question, questionIndex) => (
            <QuestionEditor
              key={question.id}
              formType={formType}
              question={question}
              sectionId={section.id}
              sectionIndex={sectionIndex}
              questionIndex={questionIndex}
              questionCount={section.questions.length}
              collapsed={collapsedQuestions.has(question.id)}
              dragged={
                draggedQuestionId === `${section.id}::${question.id}`
              }
              availableGroups={getPreviousQuestionGroups(
                sectionIndex,
                questionIndex
              )}
              previousQuestions={getPreviousQuestions(
                sectionIndex,
                questionIndex
              )}
              mappingOptions={getMappingOptions(question)}
              submissionMappings={submissionMappings}
              onSetSubmissionMapping={(field, sourceField, checked) =>
                onSetSubmissionMapping(
                  question.id,
                  field,
                  sourceField,
                  checked
                )
              }
              onUpdateAnswerDisplay={onUpdateAnswerDisplay}
              onToggle={() => onToggleQuestion(question.id)}
              onUpdate={(changes) =>
                onUpdateQuestion(question.id, changes)
              }
              onChangeType={(type) =>
                onChangeQuestionType(question, type)
              }
              onMove={(direction) =>
                onMoveQuestion(questionIndex, direction)
              }
              onDelete={() => onDeleteQuestion(question.id)}
              onDragStart={(event) =>
                onQuestionDragStart(event, question.id)
              }
              onDragEnd={onQuestionDragEnd}
              onDragOver={onQuestionDragOver}
              onDrop={(event) =>
                onQuestionDrop(event, question.id)
              }
            />
          ))}

          <Button
            variant="outline-primary"
            size="sm"
            onClick={onAddQuestion}
          >
            <FontAwesomeIcon icon={faPlus} className="me-1" />
            Add Question to This Section
          </Button>
        </Card.Body>
      )}
    </Card>
  );
}