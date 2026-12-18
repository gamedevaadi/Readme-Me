import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';
import { INTERVIEW_PROGRESS_SECTIONS, INTERVIEW_SECTION_META } from '../../content/interview';
import { usePageTitle } from '../../hooks/usePageTitle';
import {
  alignInterviewTurns,
  buildInterviewPlan,
  buildInterviewResult,
  clearInterviewDraft,
  interviewProgress,
  loadInterviewDraft,
  newInterviewTurnId,
  saveInterviewDraft,
} from '../../lib/interviewEngine';
import type {
  InterviewProfileResult,
  InterviewQuestionPlan,
  InterviewTurn,
} from '../../lib/interviewTypes';
import { getCareerProfile, saveCareerProfile } from '../../lib/profile';
import { emptyProfile, summarizeProfile, type CareerProfile } from '../../lib/profileTypes';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  CloseIcon,
  StoryIcon,
} from '../../components/ui/Icons';
import styles from './InterviewPage.module.css';

type LoadStatus = 'loading' | 'ready' | 'error';
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const LOAD_FALLBACK = "We couldn't load your career profile. Please try again.";
const SAVE_FALLBACK = "We couldn't save the interview to your career profile. Your progress is still on this device.";

export function InterviewPage() {
  usePageTitle('Career interview');

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id ?? '';

  const [base, setBase] = useState<CareerProfile | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString());
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [resumed, setResumed] = useState(false);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const [completed, setCompleted] = useState<InterviewProfileResult | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<number | null>(null);
  const autoSaveRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getCareerProfile(userId)
      .then((loaded) => {
        if (cancelled) return;
        const nextBase = loaded ?? emptyProfile();
        const draft = loadInterviewDraft(userId);
        const aligned = draft ? alignInterviewTurns(nextBase, draft.turns) : [];
        setBase(nextBase);
        setTurns(aligned);
        setStartedAt(draft?.startedAt ?? new Date().toISOString());
        setResumed(aligned.length > 0);
        setCompleted(null);
        setSaveStatus('idle');
        setSaveError(null);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : LOAD_FALLBACK);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  // Progress survives a reload or a closed tab on this device.
  useEffect(() => {
    if (status !== 'ready' || !userId || turns.length === 0) return;
    const now = new Date().toISOString();
    saveInterviewDraft({
      version: 1,
      userId,
      startedAt,
      updatedAt: now,
      turns,
    });
  }, [status, userId, turns, startedAt]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const plan = useMemo(
    () => (base ? buildInterviewPlan(base, turns) : null),
    [base, turns],
  );
  const current = plan?.next ?? null;

  const progress = useMemo(
    () => (base ? interviewProgress(base, turns, current?.section ?? null) : null),
    [base, turns, current],
  );

  const notes = useMemo(() => {
    if (!base || turns.length === 0) return {};
    return buildInterviewResult(base, turns).notes;
  }, [base, turns]);

  // Once the adaptive plan is exhausted, save the structured result.
  useEffect(() => {
    if (status !== 'ready' || !base || !plan?.done || thinking || turns.length === 0) return;
    const key = turns.map((turn) => turn.id).join('|');
    if (autoSaveRef.current === key) return;
    autoSaveRef.current = key;
    void finalize(base, turns);
    // finalize is intentionally not a dependency: it only uses setters and userId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, base, plan?.done, thinking, turns]);

  useEffect(() => {
    if (thinking || paused || completed) return;
    inputRef.current?.focus();
  }, [current?.key, thinking, paused, completed]);

  async function finalize(finalBase: CareerProfile, finalTurns: InterviewTurn[]) {
    if (!userId) return;
    const result = buildInterviewResult(finalBase, finalTurns);
    setCompleted(result);
    setSaveStatus('saving');
    setSaveError(null);
    try {
      await saveCareerProfile(userId, result.profile);
      setSaveStatus('saved');
      clearInterviewDraft(userId);
    } catch (error) {
      setSaveStatus('error');
      setSaveError(error instanceof Error ? error.message : SAVE_FALLBACK);
    }
  }

  function retrySave() {
    if (!base || !turns.length) return;
    void finalize(base, turns);
  }

  function commitAnswer(raw: string, skipped: boolean) {
    if (!base || !plan || thinking) return;
    const editing = editingIndex !== null ? turns[editingIndex] : null;
    const question = editing
      ? ({
          key: editing.questionKey,
          kind: editing.kind,
          section: editing.section,
          prompt: editing.prompt,
          hint: null,
          optional: false,
          multiline: true,
          placeholder: null,
          context: editing.context,
        } satisfies InterviewQuestionPlan)
      : current;
    if (!question) return;
    if (!skipped && !raw.trim()) return;

    const turn: InterviewTurn = {
      id: newInterviewTurnId(),
      questionKey: question.key,
      kind: question.kind,
      section: question.section,
      prompt: question.prompt,
      context: question.context,
      raw: skipped ? '' : raw.trim(),
      skipped,
      at: new Date().toISOString(),
    };

    const prefix = editingIndex !== null ? turns.slice(0, editingIndex) : turns;
    setTurns([...prefix, turn]);
    setInput('');
    setEditingIndex(null);
    setResumed(false);
    setThinking(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setThinking(false);
    }, 420);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    commitAnswer(input, false);
  }

  function handleSkip() {
    if (!current?.optional) return;
    commitAnswer('', true);
  }

  function startEdit(index: number) {
    if (thinking || completed) return;
    const turn = turns[index];
    if (!turn) return;
    setEditingIndex(index);
    setInput(turn.raw);
    setPaused(false);
  }

  function cancelEdit() {
    setEditingIndex(null);
    setInput('');
  }

  function startOver() {
    const ok = window.confirm(
      'Start a new interview? Your saved answers from this draft will be cleared. Your career profile is not changed.',
    );
    if (!ok) return;
    clearInterviewDraft(userId);
    setTurns([]);
    setInput('');
    setEditingIndex(null);
    setCompleted(null);
    setSaveStatus('idle');
    setSaveError(null);
    setResumed(false);
    setPaused(false);
    setStartedAt(new Date().toISOString());
    autoSaveRef.current = null;
  }

  const sectionLabel = current ? INTERVIEW_SECTION_META[current.section].label : 'Review';
  const editingTurn = editingIndex !== null ? turns[editingIndex] : null;
  const percent = completed ? 100 : progress?.percent ?? 0;
  const covered = progress?.covered.length ?? 0;

  const header = (
    <header className={styles.head}>
      <div className={styles.headCopy}>
        <p className={styles.eyebrow}>Career interview</p>
        <h1 className={styles.title}>
          One question at a time, <em className="serif-accent">then a profile.</em>
        </h1>
        <p className={styles.headText}>
          Answer in your own words. I only turn what you say into structured details, and I will flag
          anything that is still missing instead of filling it in for you.
        </p>
      </div>
      <div className={styles.headActions}>
        <Link to="/dashboard/profile" className="btn btn--secondary">
          <ArrowLeftIcon width={16} height={16} />
          Career profile
        </Link>
      </div>
    </header>
  );

  if (status === 'loading') {
    return (
      <div className={styles.page}>
        <div className="container">
          {header}
          <div className={styles.stateCard} role="status" aria-live="polite">
            <span className="btn__spinner" aria-hidden="true" />
            <span>Opening your career profile…</span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error' || !base) {
    return (
      <div className={styles.page}>
        <div className="container">
          {header}
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateMark} aria-hidden="true">
              <AlertIcon width={22} height={22} />
            </span>
            <h2 className={styles.stateTitle}>We couldn&rsquo;t load your career profile</h2>
            <p className={styles.stateText}>{loadError ?? LOAD_FALLBACK}</p>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setStatus('loading');
                setLoadError(null);
                setReloadKey((key) => key + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className="container">
        {header}

        <section className={styles.progressPanel} aria-label="Interview progress">
          <div className={styles.progressTop}>
            <p className={styles.progressLabel}>
              <StoryIcon width={16} height={16} />
              <span>{completed ? 'Interview complete' : sectionLabel}</span>
            </p>
            <p className={styles.progressCount}>
              {covered} of {INTERVIEW_PROGRESS_SECTIONS.length} topics
            </p>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Interview topics covered"
          >
            <span className={styles.progressFill} style={{ width: `${percent}%` }} />
          </div>
          <p className={styles.progressNote}>
            Progress saves automatically on this device. You can leave and resume where you stopped.
          </p>
        </section>

        {completed ? (
          <section className={styles.complete} aria-labelledby="complete-heading">
            <div className={styles.completeMark} aria-hidden="true">
              <CheckIcon width={26} height={26} />
            </div>
            <p className={styles.completeEyebrow}>That&rsquo;s everything</p>
            <h2 id="complete-heading" className={styles.completeTitle}>
              Your interview is <em className="serif-accent">complete.</em>
            </h2>
            <p className={styles.completeText}>
              {summarizeProfile(completed.profile) || 'Your profile basics were captured.'}
              {completed.data.extras.achievements.length
                ? ` · ${completed.data.extras.achievements.length} achievement${completed.data.extras.achievements.length === 1 ? '' : 's'}`
                : ''}
              {completed.data.extras.leadership.length
                ? ` · ${completed.data.extras.leadership.length} leadership entr${completed.data.extras.leadership.length === 1 ? 'y' : 'ies'}`
                : ''}
              {completed.data.extras.volunteering.length
                ? ` · ${completed.data.extras.volunteering.length} volunteering entr${completed.data.extras.volunteering.length === 1 ? 'y' : 'ies'}`
                : ''}
            </p>

            {completed.missing.length > 0 ? (
              <div className={styles.missing}>
                <p className={styles.missingTitle}>Still missing</p>
                <ul className={styles.missingList}>
                  {completed.missing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className={styles.missingText}>
                  These were left blank rather than guessed. You can add them in the manual editor.
                </p>
              </div>
            ) : (
              <p className={styles.completeNote}>Nothing essential was left blank.</p>
            )}

            {saveStatus === 'saving' ? (
              <p className={styles.saveLine} role="status">
                <span className="btn__spinner" aria-hidden="true" />
                Saving the structured result to your career profile…
              </p>
            ) : saveStatus === 'saved' ? (
              <p className={styles.saveLineSuccess} role="status">
                <CheckIcon width={16} height={16} />
                Saved to your career profile.
              </p>
            ) : saveStatus === 'error' ? (
              <div className={styles.saveError} role="alert">
                <AlertIcon width={17} height={17} />
                <div>
                  <p>{saveError ?? SAVE_FALLBACK}</p>
                  <button type="button" className="btn btn--secondary btn--sm" onClick={retrySave}>
                    Try saving again
                  </button>
                </div>
              </div>
            ) : null}

            <div className={styles.completeActions}>
              <Link to="/dashboard/profile" className="btn btn--primary">
                Review career profile
              </Link>
              <Link to="/dashboard/profile/import/manual" className="btn btn--secondary">
                Edit missing details
              </Link>
              <button type="button" className={styles.textButton} onClick={startOver}>
                Start a new interview
              </button>
            </div>
          </section>
        ) : paused ? (
          <section className={styles.pauseCard} aria-labelledby="pause-heading">
            <p className={styles.pauseEyebrow}>Paused</p>
            <h2 id="pause-heading" className={styles.pauseTitle}>
              Take your time.
            </h2>
            <p className={styles.pauseText}>
              Your answers so far are saved on this device. Resume when you are ready, or leave and
              come back later.
            </p>
            <div className={styles.pauseActions}>
              <button type="button" className="btn btn--primary" onClick={() => setPaused(false)}>
                Resume interview
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => navigate('/dashboard/profile')}
              >
                Save &amp; exit
              </button>
            </div>
          </section>
        ) : (
          <div className={styles.interview}>
            <ol className={styles.transcript} aria-label="Interview so far">
              {turns.map((turn, index) => {
                const note = notes[turn.id];
                return (
                  <li key={turn.id} className={styles.turn}>
                    <div className={styles.questionRow}>
                      <span className={styles.assistantMark} aria-hidden="true">
                        Q
                      </span>
                      <p className={styles.question}>{turn.prompt}</p>
                    </div>
                    {turn.skipped ? (
                      <p className={styles.skipped}>Skipped</p>
                    ) : (
                      <div className={styles.answerRow}>
                        <p className={styles.answer}>{turn.raw}</p>
                        <button
                          type="button"
                          className={styles.editButton}
                          onClick={() => startEdit(index)}
                          disabled={thinking}
                        >
                          Edit
                        </button>
                      </div>
                    )}
                    {note ? <p className={styles.note}>{note}</p> : null}
                  </li>
                );
              })}
              {thinking ? (
                <li className={styles.thinking} role="status" aria-live="polite">
                  <span className={styles.thinkingDot} aria-hidden="true" />
                  <span>Thinking about the next question…</span>
                </li>
              ) : null}
            </ol>

            {!thinking && current ? (
              <section className={styles.ask} aria-labelledby="current-question" aria-live="polite">
                <div className={styles.askTop}>
                  <p className={styles.askEyebrow}>
                    {INTERVIEW_SECTION_META[editingTurn?.section ?? current.section].label}
                    {editingTurn ? ' · editing' : current.optional ? ' · optional' : ''}
                  </p>
                  {resumed ? (
                    <p className={styles.resumeNote}>
                      <CheckIcon width={14} height={14} />
                      Picking up where you left off
                    </p>
                  ) : null}
                </div>
                <h2 id="current-question" className={styles.askTitle}>
                  {editingTurn?.prompt ?? current.prompt}
                </h2>
                {editingTurn ? (
                  <p className={styles.askHint}>
                    Editing this answer will re-ask the questions that followed it.
                  </p>
                ) : current.hint ? (
                  <p className={styles.askHint}>{current.hint}</p>
                ) : null}

                <form className={styles.composer} onSubmit={handleSubmit}>
                  <label htmlFor="interview-answer" className="sr-only">
                    Your answer
                  </label>
                  <textarea
                    id="interview-answer"
                    ref={inputRef}
                    className={styles.textarea}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        if (input.trim() && !thinking) commitAnswer(input, false);
                      }
                    }}
                    rows={current.multiline ? 4 : 2}
                    placeholder={editingTurn ? 'Your corrected answer' : current.placeholder ?? 'Type your answer…'}
                    disabled={thinking}
                  />
                  <div className={styles.composerActions}>
                    <button
                      type="submit"
                      className="btn btn--primary"
                      disabled={!input.trim() || thinking}
                    >
                      Send
                    </button>
                    {editingTurn ? (
                      <button type="button" className="btn btn--secondary" onClick={cancelEdit}>
                        Cancel edit
                      </button>
                    ) : current.optional ? (
                      <button type="button" className="btn btn--secondary" onClick={handleSkip}>
                        Skip
                      </button>
                    ) : null}
                    <span className={styles.enterHint}>Enter sends · Shift + Enter adds a line</span>
                  </div>
                </form>

                <div className={styles.sessionActions}>
                  <button type="button" className={styles.textButton} onClick={() => setPaused(true)}>
                    Pause
                  </button>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => navigate('/dashboard/profile')}
                  >
                    Save &amp; exit
                  </button>
                </div>
              </section>
            ) : null}

            {turns.length > 0 ? (
              <div className={styles.resetRow}>
                <button type="button" className={styles.textButton} onClick={startOver}>
                  <CloseIcon width={14} height={14} />
                  Start over
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
