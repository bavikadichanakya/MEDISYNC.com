import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Activity, Folder, Calendar as CalendarIcon, LogOut, User, Scan, TrendingUp, Pill, Bell, ChevronLeft, ChevronRight, ShoppingCart } from 'lucide-react';
import TimelineView from './views/TimelineView';
import TrendsView from './views/TrendsView';
import FolderView from './views/FolderView';
import AppointmentsView from './views/AppointmentsView';
import ProfileView from './views/ProfileView';
import AIOrganizerView from './views/AIOrganizerView';
import PrescriptionsView from './views/PrescriptionsView';
import PharmacyView from './views/PharmacyView';
import SmartAlerts from './SmartAlerts';
import AIChatbot from './AIChatbot';
import Ferrofluid from './Ferrofluid';
import './DashboardLayout.css';
import './views/Views.css';

function SidebarNavItem({ item, isActive }) {
  return (
    <button
      onClick={item.onClick}
      className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
      title={item.label}
    >
      {item.icon}
      <span className="nav-text-reveal">{item.label}</span>
    </button>
  );
}

export default function DashboardLayout({ session }) {
  const email = session?.user?.email || 'User';
  const [activeTab, setActiveTab] = useState('timeline');
  const [showAlerts, setShowAlerts] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [highlightedRecordId, setHighlightedRecordId] = useState(null);

  const navItems = [
    { label: 'Timeline', icon: <Activity size={20}/>, onClick: () => setActiveTab('timeline'), id: 'timeline' },
    { label: 'Prescriptions', icon: <Pill size={20}/>, onClick: () => setActiveTab('prescriptions'), id: 'prescriptions' },
    { label: 'Pharmacy', icon: <ShoppingCart size={20}/>, onClick: () => setActiveTab('pharmacy'), id: 'pharmacy' },
    { label: 'Trends', icon: <TrendingUp size={20}/>, onClick: () => setActiveTab('trends'), id: 'trends' },
    { label: 'Folders', icon: <Folder size={20}/>, onClick: () => setActiveTab('folders'), id: 'folders' },
    { label: 'Appointments', icon: <CalendarIcon size={20}/>, onClick: () => setActiveTab('appointments'), id: 'appointments' },
    { label: 'Profile', icon: <User size={20}/>, onClick: () => setActiveTab('profile'), id: 'profile' },
    { label: 'AI Organizer', icon: <Scan size={20}/>, onClick: () => setActiveTab('ai-organizer'), id: 'ai-organizer' },
  ];


  
  const handleAlertClick = (alert) => {
    setShowAlerts(false);
    if (alert.recordId) {
      setHighlightedRecordId(alert.recordId);
      setActiveTab('timeline');
    } else if (alert.type === 'appointment') {
      setActiveTab('appointments');
    }
  };

  const renderView = () => {
    switch(activeTab) {
      case 'timeline': return <TimelineView session={session} highlightedRecordId={highlightedRecordId} />;
      case 'prescriptions': return <PrescriptionsView session={session} />;
      case 'pharmacy': return <PharmacyView session={session} />;
      case 'trends': return <TrendsView session={session} />;
      case 'folders': return <FolderView session={session} />;
      case 'appointments': return <AppointmentsView session={session} />;
      case 'profile': return <ProfileView session={session} />;
      case 'ai-organizer': return <AIOrganizerView session={session} />;
      default: return <TimelineView session={session} />;
    }
  };

  return (
    <div className="dashboard-container">
      <Ferrofluid />
      <div className="dashboard-layout">
        <aside className={`dashboard-sidebar ${isSidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-header">
            {!isSidebarCollapsed && (
              <div className="navbar-brand">
                <h2 className="navbar-logo">MEDISYNC</h2>
                <img src="/logo.jpg" alt="Logo" className="navbar-logo-img" onError={(e) => e.target.style.display='none'} />
              </div>
            )}
            <button className="sidebar-toggle" onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} title="Toggle Sidebar">
              {isSidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
            </button>
          </div>
          
          <nav className="sidebar-nav">
            {navItems.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={item}
                isActive={activeTab === item.id}
              />
            ))}
            
            <button 
              className="sidebar-nav-item small-signout-btn" 
              onClick={() => supabase.auth.signOut()} 
              title="Sign Out"
            >
              <LogOut size={16} />
              <span className="nav-text-reveal">Sign Out</span>
            </button>
          </nav>
          
          <div className="sidebar-footer">
            <span className="user-email">{email}</span>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="dashboard-main">
          <header className="dashboard-top-bar">
            <div className="top-bar-right">
              <div className="top-bar-user">
                <User size={16} />
                <span>{email}</span>
              </div>
              <div className="bell-trigger">
                <button className="bell-btn" onClick={() => setShowAlerts(!showAlerts)} title="Notifications">
                  <Bell size={18} />
                  <span className="bell-indicator"></span>
                </button>
                {showAlerts && <SmartAlerts session={session} onClose={() => setShowAlerts(false)} onAlertClick={handleAlertClick} />}
              </div>
            </div>
          </header>
          {renderView()}
        </main>
      </div>

      {/* Floating AI Assistant */}
      <AIChatbot session={session} />
    </div>
  );
}
