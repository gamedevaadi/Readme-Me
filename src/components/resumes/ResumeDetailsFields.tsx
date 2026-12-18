import { TEMPLATES, type TemplateId } from '../../content/landing';
import type { ResumeDetailsErrors } from '../../lib/resumeForm';
import type { ResumeDetails } from '../../lib/resumes';
import { RESUME_ROLE_MAX, RESUME_TITLE_MAX } from '../../lib/validation';
import { SelectField, TextField } from '../ui/Form';

interface ResumeDetailsFieldsProps {
  idPrefix: string;
  value: ResumeDetails;
  errors: ResumeDetailsErrors;
  onChange: (next: ResumeDetails) => void;
  /** Called with only the field that changed, for clearing field errors. */
  onFieldChange?: (field: keyof ResumeDetails) => void;
  disabled?: boolean;
  /** The editor picks the template beside the live preview instead. */
  showTemplate?: boolean;
}

/**
 * The editable details every resume has today: title, target role and
 * template. Shared by the "new resume" dialog and the edit screen.
 */
export function ResumeDetailsFields({
  idPrefix,
  value,
  errors,
  onChange,
  onFieldChange,
  disabled,
  showTemplate = true,
}: ResumeDetailsFieldsProps) {
  const selectedTemplate = TEMPLATES.find((template) => template.id === value.templateId);

  return (
    <>
      <TextField
        id={`${idPrefix}-title`}
        name="title"
        type="text"
        label="Resume title"
        placeholder="e.g. Product Designer — 2026"
        autoComplete="off"
        maxLength={RESUME_TITLE_MAX + 20}
        value={value.title}
        onChange={(event) => {
          onChange({ ...value, title: event.target.value });
          onFieldChange?.('title');
        }}
        error={errors.title}
        hint="A working name only you will see."
        disabled={disabled}
        required
      />

      <TextField
        id={`${idPrefix}-role`}
        name="targetRole"
        type="text"
        label="Target role"
        optional
        placeholder="e.g. Senior Product Designer"
        autoComplete="off"
        maxLength={RESUME_ROLE_MAX + 20}
        value={value.targetRole}
        onChange={(event) => {
          onChange({ ...value, targetRole: event.target.value });
          onFieldChange?.('targetRole');
        }}
        error={errors.targetRole}
        hint="Keeps this resume easy to recognise in your dashboard."
        disabled={disabled}
      />

      {showTemplate ? (
        <SelectField
          id={`${idPrefix}-template`}
          name="templateId"
          label="Template"
          value={value.templateId}
          onChange={(event) => {
            onChange({ ...value, templateId: event.target.value as TemplateId });
            onFieldChange?.('templateId');
          }}
          hint={
            selectedTemplate
              ? `${selectedTemplate.tagline}. Best for ${selectedTemplate.bestFor.toLowerCase()}.`
              : undefined
          }
          disabled={disabled}
        >
          {TEMPLATES.map((template) => (
            <option key={template.id} value={template.id}>
              {template.index} — {template.name} · {template.tagline}
            </option>
          ))}
        </SelectField>
      ) : null}
    </>
  );
}
