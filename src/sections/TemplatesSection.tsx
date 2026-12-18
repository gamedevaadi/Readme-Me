import { useState } from 'react';
import { TemplateDialog } from '../components/templates/TemplateDialog';
import { TemplatePreview } from '../components/templates/TemplatePreview';
import { ArrowUpRightIcon } from '../components/ui/Icons';
import { Reveal } from '../components/ui/Reveal';
import { SectionIntro } from '../components/ui/SectionIntro';
import { SECTION_IDS, TEMPLATES, type Template } from '../content/landing';
import styles from './TemplatesSection.module.css';

export function TemplatesSection() {
  const [selected, setSelected] = useState<Template | null>(null);

  return (
    <section
      id={SECTION_IDS.templates}
      className={styles.section}
      aria-labelledby="templates-title"
    >
      <div className="container">
        <Reveal>
          <SectionIntro
            eyebrow="Templates"
            titleId="templates-title"
            title={
              <>
                Five ways to tell <em className="serif-accent">one</em> career.
              </>
            }
            lede="Same profile, five distinct structures. Open any preview to compare the layouts up close — every resume shown uses sample content."
          />
        </Reveal>

        <div className={styles.gallery}>
          {TEMPLATES.map((template, index) => (
            <Reveal key={template.id} className={styles.cell} delay={(index % 3) * 80}>
              <button
                type="button"
                className={styles.card}
                onClick={() => setSelected(template)}
                aria-label={`Open a larger preview of ${template.name} — ${template.tagline}`}
              >
                <span className={styles.cardTop}>
                  <span className={styles.cardIndex}>{template.index}</span>
                  <span className={styles.cardAction}>
                    Preview
                    <ArrowUpRightIcon width={15} height={15} />
                  </span>
                </span>

                <span className={styles.preview}>
                  <TemplatePreview templateId={template.id} />
                </span>

                <span className={styles.cardMeta}>
                  <span className={styles.cardName}>{template.name}</span>
                  <span className={styles.cardTagline}>{template.tagline}</span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>

        <p className={styles.footnote}>
          Previews show sample content. Choosing and editing a template arrives with the resume
          workspace.
        </p>
      </div>

      {selected ? (
        <TemplateDialog template={selected} onClose={() => setSelected(null)} />
      ) : null}
    </section>
  );
}
