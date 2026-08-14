import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./launcher/launcher.component').then((m) => m.LauncherComponent),
  },
  {
    path: 'dashboards',
    loadComponent: () =>
      import('./dashboards/dashboards.component').then((m) => m.DashboardsComponent),
  },
  {
    path: 'field',
    loadComponent: () =>
      import('./field/field.component').then((m) => m.FieldComponent),
  },
  {
    path: 'templates',
    loadComponent: () =>
      import('./templates/templates.component').then((m) => m.TemplatesComponent),
  },
  { path: '**', redirectTo: '' },
];
