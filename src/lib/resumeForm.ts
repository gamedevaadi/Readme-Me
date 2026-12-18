import type { ResumeDetails } from './resumes';
import { validateResumeTitle, validateTargetRole } from './validation';

export interface ResumeDetailsErrors {
  title?: string | null;
  targetRole?: string | null;
}

export const EMPTY_RESUME_DETAILS: ResumeDetails = {
  title: '',
  targetRole: '',
  templateId: 'ledger',
};

export function validateResumeDetails(details: ResumeDetails): ResumeDetailsErrors {
  return {
    title: validateResumeTitle(details.title),
    targetRole: validateTargetRole(details.targetRole),
  };
}

export function hasErrors(errors: ResumeDetailsErrors): boolean {
  return Boolean(errors.title || errors.targetRole);
}
