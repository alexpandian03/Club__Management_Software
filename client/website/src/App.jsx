import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout.jsx';
import { CardSkeleton } from './components/common/LoadingSkeleton.jsx';

// Route-level code splitting
const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const ProjectsListPage = lazy(() => import('./pages/ProjectsListPage.jsx'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage.jsx'));
const MeetingsListPage = lazy(() => import('./pages/MeetingsListPage.jsx'));
const MembersPage = lazy(() => import('./pages/MembersPage.jsx'));
const NewsListPage = lazy(() => import('./pages/NewsListPage.jsx'));
const NewsDetailPage = lazy(() => import('./pages/NewsDetailPage.jsx'));
const DynamicPage = lazy(() => import('./pages/DynamicPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

const PageLoader = () => (
  <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
    <CardSkeleton count={3} />
  </div>
);

export function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="projects" element={<ProjectsListPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="meetings" element={<MeetingsListPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="news" element={<NewsListPage />} />
          <Route path="news/:slug" element={<NewsDetailPage />} />
          <Route path="pages/:slug" element={<DynamicPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
