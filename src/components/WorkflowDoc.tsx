import React from 'react';
import {useLanguage} from '@site/src/context/LanguageContext';
import GithubLink from '@site/src/components/GithubLink';

interface WorkflowDocProps {
  /** README.md (English) */
  en: React.ComponentType;
  /** README.zh.md (Chinese), optional - falls back to English when absent */
  zh?: React.ComponentType;
  /** Source GitHub repository URL */
  githubUrl?: string;
}

export default function WorkflowDoc({en, zh, githubUrl}: WorkflowDocProps) {
  const {language} = useLanguage();
  const Content = language === 'zh' && zh ? zh : en;

  return (
    <div className="markdown workflow-readme">
      {githubUrl && <GithubLink url={githubUrl} />}
      <Content />
    </div>
  );
}
