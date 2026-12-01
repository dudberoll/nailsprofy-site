export default {
  config: { locales: ['ru'] },
  bootstrap(app) {
    app.addMenuLink({
      to: '/plugins/nailsprofi-editor',
      icon: () => '✦',
      intlLabel: { id: 'nailsprofi.editor', defaultMessage: 'NailsProfi' },
      Component: () => import('./editor/EditorApp.jsx'),
      permissions: [],
    });
  },
};
