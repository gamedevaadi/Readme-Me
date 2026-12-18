import type { ProcessStep, StepArtifact } from '../content/landing';
import { PROCESS_STEPS } from '../content/landing';
import { cx } from '../lib/cx';
import { Reveal } from '../components/ui/Reveal';
import { SectionIntro } from '../components/ui/SectionIntro';
import styles from './ProcessSection.module.css';

const IMPORT_SOURCES = [
  { name: 'GitHub', detail: 'Repositories & languages', state: 'Included', tone: 'ready' },
  { name: 'LinkedIn', detail: 'PDF export', state: 'Included', tone: 'ready' },
  { name: 'By hand', detail: 'The missing details', state: 'You add', tone: 'open' },
] as const;

const INTERVIEW_PROGRESS = [true, true, true, true, false, false, false] as const;

function ImportArtifact() {
  return (
    <div className={cx(styles.panel, styles.sourcePanel)} aria-hidden="true">
      {IMPORT_SOURCES.map((source) => (
        <div className={styles.sourceRow} key={source.name}>
          <span className={styles.sourceName}>{source.name}</span>
          <span className={styles.sourceDetail}>{source.detail}</span>
          <span className={cx(styles.sourceState, source.tone === 'open' && styles.sourceStateOpen)}>
            <i aria-hidden="true" />
            {source.state}
          </span>
        </div>
      ))}
    </div>
  );
}

function InterviewArtifact() {
  return (
    <div className={cx(styles.panel, styles.chatPanel)} aria-hidden="true">
      <div className={styles.chatPrompt}>
        <p className={styles.chatMeta}>AI interview · Question 4 of 7</p>
        <p className={styles.chatQuestion}>“What changed for the team after you shipped it?”</p>
      </div>
      <div className={styles.chatAnswer}>
        <p className={styles.chatMeta}>Your answer</p>
        <p className={styles.chatReply}>
          “Onboarding went from five days to two. Support tickets dropped by a third.”
        </p>
      </div>
      <div className={styles.chatProgress}>
        {INTERVIEW_PROGRESS.map((done, index) => (
          <span key={index} data-on={done || undefined} />
        ))}
      </div>
    </div>
  );
}

function ResumeArtifact() {
  return (
    <div className={cx(styles.panel, styles.resultPanel)} aria-hidden="true">
      <div className={styles.resultSheet}>
        <p className={styles.resultName}>Amara Okafor</p>
        <p className={styles.resultRole}>Senior Product Designer</p>
        <span className={styles.resultRule} />
        <div className={styles.resultLines}>
          <span style={{ width: '94%' }} />
          <span style={{ width: '86%' }} />
          <span style={{ width: '71%' }} />
        </div>
        <p className={styles.resultLabel}>Experience</p>
        <div className={styles.resultLines}>
          <span style={{ width: '90%' }} />
          <span style={{ width: '82%' }} />
          <span style={{ width: '64%' }} />
        </div>
      </div>
      <div className={styles.resultBar}>
        <span className={styles.resultDot} aria-hidden="true" />
        <span className={styles.resultBarText}>Resume ready</span>
        <span className={styles.resultFormat}>PDF · A4</span>
      </div>
    </div>
  );
}

function Artifact({ kind }: { kind: StepArtifact }) {
  switch (kind) {
    case 'import':
      return <ImportArtifact />;
    case 'interview':
      return <InterviewArtifact />;
    case 'resume':
      return <ResumeArtifact />;
  }
}

export function ProcessSection() {
  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="process-title">
      <div className="container">
        <Reveal>
          <SectionIntro
            eyebrow="How it works"
            titleId="process-title"
            title={
              <>
                From scattered details to a resume that reads like{' '}
                <em className="serif-accent">you</em>.
              </>
            }
            lede="Three steps, one conversation. You bring the experience; the platform helps you shape it into something clear, specific and ready to send."
          />
        </Reveal>

        <ol className={styles.steps}>
          {PROCESS_STEPS.map((step: ProcessStep, index: number) => (
            <li className={styles.step} key={step.number}>
              <Reveal className={styles.stepInner} delay={index * 90}>
                <div className={styles.stepHead}>
                  <span className={styles.stepNumber}>{step.number}</span>
                  <span className={styles.stepOf}>of 03</span>
                </div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepDesc}>{step.description}</p>
                <div className={styles.artifact}>
                  <Artifact kind={step.artifact} />
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
