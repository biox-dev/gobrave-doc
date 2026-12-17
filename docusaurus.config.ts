import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: 'gobrave',
  tagline: 'Bioinformatics Reactive Analysis & Visualization Engine',
  favicon: 'img/favicon.ico',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  // Set the production url of your site here
  url: 'https://biox-dev.github.io',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: '/gobrave-doc/',

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'biox-dev', // Usually your GitHub org/user name.
  projectName: 'gobrave-doc', // Usually your repo name.

  onBrokenLinks: 'throw',

  // English is the default locale (README.md in workflow/script repos);
  // Chinese (README.zh.md) lives under i18n/zh-cn/.
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'zh-cn'],
    localeConfigs: {
      en: {
        label: 'English',
        htmlLang: 'en',
      },
      'zh-cn': {
        label: '简体中文',
        htmlLang: 'zh-cn',
      },
    },
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          // Script ids are UUIDs and may start with digits (e.g. 46904196-...).
          // Keep doc ids identical to file names instead of stripping the
          // numeric prefix that Docusaurus treats as an ordering prefix.
          numberPrefixParser: false,
          // Workflow/script submodules are rendered by the generator script
          // instead of being treated as plain docs.
          exclude: ['workflows/*/**', 'scripts/*/**'],
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: 'img/docusaurus-social-card.jpg',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      // logo.svg 已包含 gobrave 字样，这里留空避免文字重复展示
      title: '',
      logo: {
        alt: 'gobrave',
        src: 'img/logo.svg',
        srcDark: 'img/logo-dark.svg',
        width: 128,
        height: 32,
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'quickStartSidebar',
          position: 'left',
          label: 'Quick Start',
        },
        {
          type: 'docSidebar',
          sidebarId: 'workflowsSidebar',
          position: 'left',
          label: 'Workflows',
        },
        {
          type: 'docSidebar',
          sidebarId: 'scriptsSidebar',
          position: 'left',
          label: 'Scripts',
        },
        {
          href: 'https://github.com/biox-dev/gobrave',
          label: 'GitHub',
          position: 'right',
        },
        {
          type: 'localeDropdown',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      copyright: `Copyright © ${new Date().getFullYear()} gobrave. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
