import React from 'react';
import {useLanguage} from '@site/src/context/LanguageContext';
import styles from './LanguageToggleNavbarItem.module.css';

export default function LanguageToggleNavbarItem() {
  const {language, setLanguage} = useLanguage();

  return (
    <div className={styles.toggle} role="group" aria-label="Language">
      <button
        type="button"
        className={`${styles.button} ${language === 'zh' ? styles.active : ''}`}
        onClick={() => setLanguage('zh')}
        aria-pressed={language === 'zh'}>
        中文
      </button>
      <span className={styles.separator} aria-hidden="true">
        /
      </span>
      <button
        type="button"
        className={`${styles.button} ${language === 'en' ? styles.active : ''}`}
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}>
        English
      </button>
    </div>
  );
}
