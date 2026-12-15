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

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          // Workflow submodules are rendered by the generator script instead
          // of being treated as plain docs.
          exclude: ['workflows/*/**'],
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
        width: 128,
        height: 32,
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'quickStartSidebar',
          position: 'left',
          label: '快速开始',
        },
         {
          type: 'docSidebar',
          sidebarId: 'workflowsSidebar',
          position: 'left',
          label: '流程仓库',
        },{
          type: 'docSidebar',
          sidebarId: 'scriptsSidebar',
          position: 'left',
          label: '脚本仓库',
        },
       
        {
          type: 'custom-languageToggle',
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
