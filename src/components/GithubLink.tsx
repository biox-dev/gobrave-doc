import React, {useState} from 'react';

interface GithubLinkProps {
  url: string;
  /** Optional display label; defaults to the GitHub repo/path after github.com/ */
  label?: string;
}

export default function GithubLink({url, label}: GithubLinkProps) {
  const [copied, setCopied] = useState(false);
  const displayLabel =
    label ||
    url.replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\.git$/, '');

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for browsers without Clipboard API
      const textarea = document.createElement('textarea');
      textarea.value = url;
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
    <div className="workflow-github-link">
      <a href={url} target="_blank" rel="noopener noreferrer" title={url}>
        GitHub: {displayLabel}
      </a>
      <button
        type="button"
        className="workflow-copy-button"
        onClick={copyUrl}
        title={url}
      >
        {copied ? '已复制' : '复制'}
      </button>
    </div>
  );
}
