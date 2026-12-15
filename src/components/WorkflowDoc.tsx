import React from 'react';
import {useLanguage} from '@site/src/context/LanguageContext';

interface WorkflowDocProps {
  /** README.md (English) */
  en: React.ComponentType;
  /** README.zh.md (Chinese), optional - falls back to English when absent */
  zh?: React.ComponentType;
}

export default function WorkflowDoc({en, zh}: WorkflowDocProps) {
  const {language} = useLanguage();
  const Content = language === 'zh' && zh ? zh : en;

  return (
    <div className="markdown workflow-readme">
      <Content />
    </div>
  );
}
