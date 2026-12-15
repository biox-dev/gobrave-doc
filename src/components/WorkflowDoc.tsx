import React, {useState} from 'react';
import {useLanguage} from '@site/src/context/LanguageContext';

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
  const [copied, setCopied] = useState(false);
  const Content = language === 'zh' && zh ? zh : en;
  const repoName = githubUrl
    ? githubUrl.replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\.git$/, '')
    : '';

  const copyGithubUrl = async () => {
    if (!githubUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(githubUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for browsers without Clipboard API
      const textarea = document.createElement('textarea');
      textarea.value = githubUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="markdown workflow-readme">
      {githubUrl && (
        <div className="workflow-github-link">
          <a href={githubUrl} target="_blank" rel="noopener noreferrer">
            GitHub: {repoName}
          </a>
          <button
            type="button"
            className="workflow-copy-button"
            onClick={copyGithubUrl}
            title={githubUrl}
          >
            {copied ? '已复制' : '复制'}
          </button>
        </div>
      )}
      <Content />
    </div>
  );
}
