import React from 'react';
import {useLanguage} from '@site/src/context/LanguageContext';
import GithubLink from '@site/src/components/GithubLink';
import WorkflowDag, {
  type WorkflowDagDefinition,
  type WorkflowScriptMeta,
} from '@site/src/components/WorkflowDag';

interface WorkflowDocProps {
  /** README.md (English) */
  en: React.ComponentType;
  /** README.zh.md (Chinese), optional - falls back to English when absent */
  zh?: React.ComponentType;
  /** Source GitHub repository URL */
  githubUrl?: string;
  /** Workflow DAG definition (dag_definition.json), rendered above the README */
  dag?: WorkflowDagDefinition;
  /** Optional script metadata used to label DAG nodes */
  scripts?: Record<string, WorkflowScriptMeta>;
}

export default function WorkflowDoc({
  en,
  zh,
  githubUrl,
  dag,
  scripts,
}: WorkflowDocProps) {
  const {language} = useLanguage();
  const Content = language === 'zh' && zh ? zh : en;

  return (
    <div className="markdown workflow-readme">
      {dag && dag.nodes && dag.nodes.length > 0 ? (
        <WorkflowDag dag={dag} scripts={scripts} />
      ) : null}
      {githubUrl && <GithubLink url={githubUrl} />}
      <Content />
    </div>
  );
}
