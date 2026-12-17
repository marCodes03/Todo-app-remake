import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · Aether',
    canActivate: [guestGuard],
    loadComponent: () => import('./views/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'signup',
    title: 'Create account · Aether',
    canActivate: [guestGuard],
    loadComponent: () => import('./views/auth/signup.component').then((m) => m.SignupComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · Aether',
        data: { title: 'Dashboard', subtitle: 'Your workspace and analytics at a glance' },
        loadComponent: () => import('./views/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'kanban',
        title: 'Kanban Tasks · Aether',
        data: { title: 'Kanban Tasks', subtitle: 'Plan, track and finish' },
        loadComponent: () => import('./views/kanban/kanban.component').then((m) => m.KanbanComponent),
      },
      {
        path: 'calendar',
        title: 'Schedule · Aether',
        data: { title: 'Schedule', subtitle: 'Deadlines at a glance' },
        loadComponent: () => import('./views/calendar/calendar.component').then((m) => m.CalendarComponent),
      },
      {
        path: 'notepad',
        title: 'Notepad · Aether',
        data: { title: 'Notepad', subtitle: 'Capture ideas in Markdown' },
        loadComponent: () => import('./views/notepad/notepad.component').then((m) => m.NotepadComponent),
      },
      {
        path: 'pomodoro',
        title: 'Focus Timer · Aether',
        data: { title: 'Focus Timer', subtitle: 'Deep, time-boxed work' },
        loadComponent: () => import('./views/pomodoro/pomodoro.component').then((m) => m.PomodoroComponent),
      },
      // Analytics is part of the dashboard; keep old links working.
      { path: 'analytics', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
