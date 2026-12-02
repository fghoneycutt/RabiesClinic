
import {
  Button,
  Form,
} from 'react-bootstrap';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faList,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';

import type {
  Condition,
  QuestionGroup,
} from './formBuilder.types';

interface ConditionEditorProps {
  condition?: Condition;
  availableGroups: QuestionGroup[];
  onChange: (condition: Condition | undefined) => void;
}

export default function ConditionEditor({
  condition,
  availableGroups,
  onChange,
}: ConditionEditorProps) {
  const selectedGroup = availableGroups.find((group) =>
    group.questions.some(
      (question) => question.id === condition?.questionId
    )
  );

  const sourceQuestion = selectedGroup?.questions.find(
    (question) => question.id === condition?.questionId
  );

  const sourceOptions =
    sourceQuestion?.type === 'yes_no'
      ? ['Yes', 'No']
      : sourceQuestion?.options.filter((option) => option.trim()) ?? [];

  const selectedValues = condition?.values ?? [];

  return (
    <div className="mt-3 p-3 bg-light rounded">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <strong>
          <FontAwesomeIcon
            icon={faList}
            className="me-2 text-secondary"
          />
          Branching Rule
        </strong>

        {condition && (
          <Button
            variant="link"
            size="sm"
            className="text-danger p-0"
            onClick={() => onChange(undefined)}
          >
            <FontAwesomeIcon icon={faTrash} className="me-1" />
            Remove Rule
          </Button>
        )}
      </div>

      <p className="text-muted small mb-3">
        Optionally show this item only when an earlier public question
        has one or more matching answers.
      </p>

      <Form.Group className="mb-2">
        <Form.Label className="small">
          Show when a question in this section is answered
        </Form.Label>

        <Form.Select
          size="sm"
          value={selectedGroup?.sectionId ?? ''}
          onChange={(event) => {
            const group = availableGroups.find(
              (item) => item.sectionId === event.target.value
            );

            if (!group || group.questions.length === 0) {
              onChange(undefined);
              return;
            }

            onChange({
              questionId: group.questions[0].id,
              operator: 'equals',
              values: [],
            });
          }}
        >
          <option value="">Choose an earlier section</option>

          {availableGroups.map((group) => (
            <option key={group.sectionId} value={group.sectionId}>
              {group.sectionTitle}
            </option>
          ))}
        </Form.Select>
      </Form.Group>

      {selectedGroup && (
        <Form.Group className="mb-3">
          <Form.Label className="small">
            Which question?
          </Form.Label>

          <Form.Select
            size="sm"
            value={condition?.questionId ?? ''}
            onChange={(event) => {
              onChange({
                questionId: event.target.value,
                operator: 'equals',
                values: [],
              });
            }}
          >
            {selectedGroup.questions.map((question) => (
              <option key={question.id} value={question.id}>
                {question.label || 'Untitled Question'}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      )}

      {sourceQuestion && (
        <>
          <Form.Group className="mb-3">
            <Form.Label className="small">
              Condition
            </Form.Label>

            <Form.Select
              size="sm"
              value={condition?.operator ?? 'equals'}
              onChange={(event) =>
                onChange({
                  ...condition!,
                  operator: event.target.value as Condition['operator'],
                })
              }
            >
              <option value="equals">
                Equals any selected answer
              </option>
              <option value="not_equals">
                Does not equal any selected answer
              </option>
            </Form.Select>
          </Form.Group>

          <Form.Group>
            <Form.Label className="small">
              Matching Answer(s)
            </Form.Label>

            {sourceOptions.length > 0 ? (
              <div className="border rounded bg-white p-2">
                {sourceOptions.map((option, index) => (
                  <Form.Check
                    key={`${sourceQuestion.id}-${index}`}
                    type="checkbox"
                    id={`condition-${sourceQuestion.id}-${index}`}
                    label={option}
                    checked={selectedValues.includes(option)}
                    onChange={(event) => {
                      const updatedValues = event.target.checked
                        ? [...selectedValues, option]
                        : selectedValues.filter(
                            (value) => value !== option
                          );

                      onChange({
                        ...condition!,
                        values: updatedValues,
                      });
                    }}
                    className="mb-1"
                  />
                ))}

                <Form.Text className="text-muted">
                  Select one or more answers. Any selected answer will
                  satisfy this rule.
                </Form.Text>
              </div>
            ) : (
              <Form.Control
                size="sm"
                value={selectedValues[0] ?? ''}
                onChange={(event) =>
                  onChange({
                    ...condition!,
                    values: event.target.value
                      ? [event.target.value]
                      : [],
                  })
                }
                placeholder="Enter the matching answer"
              />
            )}
          </Form.Group>
        </>
      )}

      {availableGroups.length === 0 && (
        <small className="text-muted">
          Add an earlier public-facing question before creating a
          branching rule.
        </small>
      )}
    </div>
  );
}
