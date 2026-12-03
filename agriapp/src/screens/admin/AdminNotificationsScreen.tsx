import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  MessageSquare,
  Send,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Filter,
  Plus,
  Eye,
  Settings,
  Megaphone,
  Sliders,
  Check,
  X,
  ExternalLink,
  Smartphone,
  ShieldCheck,
  ChevronRight,
  ChevronDown
} from 'lucide-react-native';
import { API_ENDPOINTS } from '../../services';
import { CommonModal } from '../../components/CommonModal';
import { C } from './types';

export type NotificationSubTab =
  | 'dashboard'
  | 'history'
  | 'templates'
  | 'preferences'
  | 'campaigns'
  | 'failed'
  | 'settings';

export const AdminNotificationsScreen: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<NotificationSubTab>('dashboard');
  const [isLoading, setIsLoading] = useState(false);
  const [stats, setStats] = useState<any>({
    totalNotifications: 0,
    successfullyDelivered: 0,
    failedNotifications: 0,
    pendingNotifications: 0,
    whatsAppMessagesSent: 0,
    deliverySuccessPercentage: 100,
    activeCampaigns: 0,
  });

  const [history, setHistory] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [twilioStatus, setTwilioStatus] = useState<any>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');

  // Modal states
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [rawResponseModalVisible, setRawResponseModalVisible] = useState(false);
  const [templateModalVisible, setTemplateModalVisible] = useState(false);
  const [campaignModalVisible, setCampaignModalVisible] = useState(false);
  const [testMessageModalVisible, setTestMessageModalVisible] = useState(false);

  // Form states
  const [editingTemplate, setEditingTemplate] = useState<any>({
    templateName: '',
    eventType: 'ORDER_CONFIRMED',
    channel: 'WHATSAPP',
    templateContent: '',
    category: 'UTILITY',
    approvalStatus: 'APPROVED',
  });

  const [newCampaign, setNewCampaign] = useState({
    title: '',
    description: '',
    targetSegment: 'ALL_OPTED_IN',
  });

  const [testForm, setTestForm] = useState({
    phoneNumber: '',
    message: 'Hello from Mathira Organic Farming! 🌿 This is a test WhatsApp notification.',
  });

  const [actionLoading, setActionLoading] = useState(false);

  // Fetch data
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [statsRes, historyRes, templatesRes, campaignsRes, twilioRes] = await Promise.allSettled([
        fetch(API_ENDPOINTS.notificationStats).then((r) => r.json()),
        fetch(API_ENDPOINTS.notificationHistory).then((r) => r.json()),
        fetch(API_ENDPOINTS.notificationTemplates).then((r) => r.json()),
        fetch(API_ENDPOINTS.campaigns).then((r) => r.json()),
        fetch(API_ENDPOINTS.whatsappStatus).then((r) => r.json()),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value?.success) {
        setStats(statsRes.value.data);
      }
      if (historyRes.status === 'fulfilled' && historyRes.value?.success) {
        setHistory(historyRes.value.data || []);
      }
      if (templatesRes.status === 'fulfilled' && templatesRes.value?.success) {
        setTemplates(templatesRes.value.data || []);
      }
      if (campaignsRes.status === 'fulfilled' && campaignsRes.value?.success) {
        setCampaigns(campaignsRes.value.data || []);
      }
      if (twilioRes.status === 'fulfilled' && twilioRes.value?.success) {
        setTwilioStatus(twilioRes.value.data);
      }
    } catch (err: any) {
      console.warn('[AdminNotificationsScreen]: Error fetching data:', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered History
  const filteredHistory = useMemo(() => {
    let list = history;

    if (activeSubTab === 'failed') {
      list = list.filter((item) => item.status === 'FAILED' || item.status === 'UNDELIVERED');
    }

    if (statusFilter !== 'ALL') {
      list = list.filter((item) => item.status === statusFilter);
    }

    if (eventTypeFilter !== 'ALL') {
      list = list.filter((item) => item.eventType === eventTypeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (item) =>
          item.recipient?.toLowerCase().includes(q) ||
          item.messageContent?.toLowerCase().includes(q) ||
          item.providerMessageId?.toLowerCase().includes(q) ||
          item.orderId?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [history, activeSubTab, statusFilter, eventTypeFilter, searchQuery]);

  // Safe retry handler
  const handleRetry = async (historyId: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.notificationRetry(historyId), { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        Alert.alert('Retry Dispatched', 'Notification re-queued for delivery.');
        fetchData();
      } else {
        Alert.alert('Retry Failed', json.message || 'Could not retry message.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Save template handler
  const handleSaveTemplate = async () => {
    if (!editingTemplate.templateName || !editingTemplate.templateContent) {
      Alert.alert('Validation Error', 'Template name and content are required.');
      return;
    }

    setActionLoading(true);
    try {
      const endpoint = editingTemplate.id
        ? API_ENDPOINTS.notificationTemplateById(editingTemplate.id)
        : API_ENDPOINTS.notificationTemplates;
      const method = editingTemplate.id ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingTemplate),
      });
      const json = await res.json();
      if (json.success) {
        Alert.alert('Template Saved', 'WhatsApp template updated successfully.');
        setTemplateModalVisible(false);
        fetchData();
      } else {
        Alert.alert('Save Failed', json.message || 'Error saving template.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Launch campaign handler
  const handleLaunchCampaign = async (campaignId: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.campaignSend(campaignId), { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        Alert.alert('Campaign Launched! 🚀', json.message || 'Broadcast queued for eligible customers.');
        fetchData();
      } else {
        Alert.alert('Failed', json.message || 'Could not launch campaign.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Create campaign handler
  const handleCreateCampaign = async () => {
    if (!newCampaign.title) {
      Alert.alert('Validation', 'Campaign title is required.');
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.campaigns, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCampaign),
      });
      const json = await res.json();
      if (json.success) {
        Alert.alert('Success', 'Campaign created.');
        setCampaignModalVisible(false);
        fetchData();
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Send WhatsApp test message
  const handleSendTestMessage = async () => {
    if (!testForm.phoneNumber) {
      Alert.alert('Validation', 'Please enter a valid phone number (e.g. +91 9876543210)');
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(API_ENDPOINTS.whatsappSendTest, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(testForm),
      });
      const json = await res.json();
      if (json.success) {
        Alert.alert('WhatsApp Test Dispatched!', `Message SID: ${json.data?.messageSid || 'Simulated'}\nStatus: ${json.data?.status}`);
        setTestMessageModalVisible(false);
        fetchData();
      } else {
        Alert.alert('Failed', json.data?.errorMessage || 'Could not dispatch message.');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Status badge helper
  const renderStatusBadge = (status: string) => {
    const s = String(status || '').toUpperCase();
    let bg = '#F3F4F6';
    let text = '#4B5563';
    let label = s;

    if (s === 'DELIVERED') {
      bg = '#DCFCE7';
      text = '#166534';
      label = 'Delivered';
    } else if (s === 'SENT' || s === 'ACCEPTED') {
      bg = '#E0F2FE';
      text = '#0369A1';
      label = 'Sent';
    } else if (s === 'QUEUED' || s === 'SENDING') {
      bg = '#FEF3C7';
      text = '#92400E';
      label = 'Queued';
    } else if (s === 'FAILED' || s === 'UNDELIVERED') {
      bg = '#FEE2E2';
      text = '#991B1B';
      label = 'Failed';
    } else if (s === 'READ') {
      bg = '#EDE9FE';
      text = '#6B21A8';
      label = 'Read';
    }

    return (
      <View style={{ backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 }}>
        <Text style={{ color: text, fontSize: 11, fontWeight: '700' }}>{label}</Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* ── Top Header & Tab Navigation ── */}
      <View style={{ backgroundColor: C.surface, borderBottomWidth: 1, borderColor: C.border, padding: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: C.primary }}>
              Communication Management
            </Text>
            <Text style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>
              Twilio WhatsApp Real-Time Notification & Campaign Engine
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => setTestMessageModalVisible(true)}
              style={{
                backgroundColor: C.primaryLight,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Send size={14} color="#FFF" />
              <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '600' }}>Test WhatsApp</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={fetchData}
              disabled={isLoading}
              style={{
                backgroundColor: C.surface2,
                borderWidth: 1,
                borderColor: C.border,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 8,
                justifyContent: 'center',
              }}
            >
              <RefreshCw size={14} color={C.textSec} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Sub Navigation Tabs ── */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[
              { key: 'dashboard', label: 'Dashboard' },
              { key: 'history', label: 'Notification History' },
              { key: 'templates', label: 'Message Templates' },
              { key: 'campaigns', label: 'Marketing Campaigns' },
              { key: 'failed', label: 'Failed Notifications' },
              { key: 'settings', label: 'Twilio Settings' },
            ].map((tab) => {
              const active = activeSubTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveSubTab(tab.key as NotificationSubTab)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 20,
                    backgroundColor: active ? C.primary : C.surface2,
                    borderWidth: 1,
                    borderColor: active ? C.primary : C.border,
                  }}
                >
                  <Text style={{ color: active ? '#FFF' : C.textSec, fontSize: 12, fontWeight: active ? '700' : '500' }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* ── Content View ── */}
      <ScrollView style={{ flex: 1, padding: 14 }}>
        {/* ========================================================
            TAB 1: NOTIFICATION DASHBOARD
        ======================================================== */}
        {activeSubTab === 'dashboard' && (
          <View style={{ gap: 14 }}>
            {/* Twilio Status Banner */}
            <View
              style={{
                backgroundColor: twilioStatus?.mode === 'SANDBOX' ? '#FEF3C7' : '#DCFCE7',
                borderWidth: 1,
                borderColor: twilioStatus?.mode === 'SANDBOX' ? '#FCD34D' : '#86EFAC',
                borderRadius: 10,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <ShieldCheck size={20} color={twilioStatus?.mode === 'SANDBOX' ? '#D97706' : '#15803D'} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', fontSize: 13, color: twilioStatus?.mode === 'SANDBOX' ? '#92400E' : '#166534' }}>
                  {twilioStatus?.mode === 'SANDBOX' ? 'Twilio Sandbox Mode Active' : 'Mathira Verified Sender Active'}
                </Text>
                <Text style={{ fontSize: 11, color: twilioStatus?.mode === 'SANDBOX' ? '#B45309' : '#15803D' }}>
                  Sender: {twilioStatus?.senderNumber || 'whatsapp:+14155238886'} | Real-time Webhooks Active
                </Text>
              </View>
            </View>

            {/* KPI Cards Grid */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 140, backgroundColor: C.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ fontSize: 12, color: C.textSec }}>Total Messages</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: C.primary, marginTop: 4 }}>
                  {stats.totalNotifications || 0}
                </Text>
                <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Sent via Twilio API</Text>
              </View>

              <View style={{ flex: 1, minWidth: 140, backgroundColor: C.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ fontSize: 12, color: '#15803D' }}>Delivered Successfully</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: '#166534', marginTop: 4 }}>
                  {stats.successfullyDelivered || 0}
                </Text>
                <Text style={{ fontSize: 11, color: '#15803D', marginTop: 2 }}>
                  {stats.deliverySuccessPercentage || 100}% Success Rate
                </Text>
              </View>

              <View style={{ flex: 1, minWidth: 140, backgroundColor: C.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ fontSize: 12, color: '#991B1B' }}>Failed Messages</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: '#DC2626', marginTop: 4 }}>
                  {stats.failedNotifications || 0}
                </Text>
                <Text style={{ fontSize: 11, color: '#991B1B', marginTop: 2 }}>Requires retry</Text>
              </View>

              <View style={{ flex: 1, minWidth: 140, backgroundColor: C.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ fontSize: 12, color: '#92400E' }}>Pending / In Transit</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: '#D97706', marginTop: 4 }}>
                  {stats.pendingNotifications || 0}
                </Text>
                <Text style={{ fontSize: 11, color: '#92400E', marginTop: 2 }}>Queued in BullMQ</Text>
              </View>
            </View>

            {/* Channels & Volume Breakdown */}
            <View style={{ backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.border, padding: 16 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.primary, marginBottom: 12 }}>
                Channel Distribution & Reliability
              </Text>

              <View style={{ gap: 10 }}>
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary }}>WhatsApp Business</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryLight }}>100% (Primary)</Text>
                  </View>
                  <View style={{ height: 6, backgroundColor: '#E2EBE6', borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: '100%', height: '100%', backgroundColor: C.primaryLight }} />
                  </View>
                </View>

                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: C.textSec }}>DLT SMS (Fallback)</Text>
                    <Text style={{ fontSize: 12, color: C.textMuted }}>Configured</Text>
                  </View>
                  <View style={{ height: 6, backgroundColor: '#E2EBE6', borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: '15%', height: '100%', backgroundColor: '#D4AC0D' }} />
                  </View>
                </View>

                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: C.textSec }}>Expo Mobile Push</Text>
                    <Text style={{ fontSize: 12, color: C.textMuted }}>Enabled</Text>
                  </View>
                  <View style={{ height: 6, backgroundColor: '#E2EBE6', borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: '40%', height: '100%', backgroundColor: '#3B82F6' }} />
                  </View>
                </View>
              </View>
            </View>

            {/* Recent Notifications Quick Look */}
            <View style={{ backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.border, padding: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: C.primary }}>Recent Dispatches</Text>
                <TouchableOpacity onPress={() => setActiveSubTab('history')}>
                  <Text style={{ fontSize: 12, color: C.primaryLight, fontWeight: '700' }}>View All →</Text>
                </TouchableOpacity>
              </View>

              {history.slice(0, 4).map((item, idx) => (
                <View
                  key={item.id || idx}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 10,
                    borderBottomWidth: idx < 3 ? 1 : 0,
                    borderColor: C.border,
                  }}
                >
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontWeight: '700', fontSize: 13, color: C.textPrimary }}>
                        {item.recipient}
                      </Text>
                      <View style={{ backgroundColor: '#EBF6EE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                        <Text style={{ fontSize: 10, color: C.primaryLight, fontWeight: '600' }}>{item.eventType}</Text>
                      </View>
                    </View>
                    <Text numberOfLines={1} style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>
                      {item.messageContent}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    {renderStatusBadge(item.status)}
                    <Text style={{ fontSize: 10, color: C.textMuted, marginTop: 4 }}>
                      {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ========================================================
            TAB 2: NOTIFICATION HISTORY & TAB 5: FAILED
        ======================================================== */}
        {(activeSubTab === 'history' || activeSubTab === 'failed') && (
          <View style={{ gap: 12 }}>
            {/* Search & Filter Bar */}
            <View style={{ backgroundColor: C.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface2, borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: C.border }}>
                <Search size={16} color={C.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search by phone, message, order ID, or Twilio SID..."
                  style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 8, fontSize: 13, color: C.textPrimary }}
                />
                {searchQuery ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={16} color={C.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {['ALL', 'DELIVERED', 'SENT', 'QUEUED', 'FAILED'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setStatusFilter(st)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 14,
                        backgroundColor: statusFilter === st ? C.primaryLight : C.surface2,
                        borderWidth: 1,
                        borderColor: statusFilter === st ? C.primaryLight : C.border,
                      }}
                    >
                      <Text style={{ color: statusFilter === st ? '#FFF' : C.textSec, fontSize: 11, fontWeight: '600' }}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* List */}
            {filteredHistory.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                <MessageSquare size={36} color={C.textMuted} />
                <Text style={{ fontSize: 14, color: C.textSec, marginTop: 8 }}>No notifications found matching criteria.</Text>
              </View>
            ) : (
              filteredHistory.map((item, idx) => (
                <View
                  key={item.id || idx}
                  style={{
                    backgroundColor: C.surface,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: C.border,
                    padding: 14,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontWeight: '800', fontSize: 14, color: C.textPrimary }}>
                          {item.recipient}
                        </Text>
                        <View style={{ backgroundColor: '#EBF6EE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                          <Text style={{ fontSize: 11, color: C.primaryLight, fontWeight: '700' }}>{item.eventType}</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>
                        SID: {item.providerMessageId || 'Pending Callback'} | Order: {item.orderId || 'N/A'}
                      </Text>
                    </View>

                    {renderStatusBadge(item.status)}
                  </View>

                  <Text style={{ fontSize: 13, color: C.textPrimary, backgroundColor: C.surface2, padding: 10, borderRadius: 8 }}>
                    {item.messageContent}
                  </Text>

                  {item.errorMessage ? (
                    <Text style={{ fontSize: 11, color: '#DC2626' }}>
                      Error: {item.errorMessage}
                    </Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={{ fontSize: 11, color: C.textMuted }}>
                      {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedRecord(item);
                          setDetailModalVisible(true);
                        }}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border }}
                      >
                        <Text style={{ fontSize: 11, color: C.textPrimary, fontWeight: '600' }}>View Details</Text>
                      </TouchableOpacity>

                      {(item.status === 'FAILED' || item.status === 'UNDELIVERED') ? (
                        <TouchableOpacity
                          onPress={() => handleRetry(item.id)}
                          disabled={actionLoading}
                          style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#DC2626' }}
                        >
                          <Text style={{ fontSize: 11, color: '#FFF', fontWeight: '700' }}>Retry Send</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* ========================================================
            TAB 3: MESSAGE TEMPLATES
        ======================================================== */}
        {activeSubTab === 'templates' && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: C.textSec }}>
                Configured WhatsApp Business Templates ({templates.length})
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setEditingTemplate({
                    templateName: '',
                    eventType: 'ORDER_CONFIRMED',
                    channel: 'WHATSAPP',
                    templateContent: '',
                    category: 'UTILITY',
                    approvalStatus: 'PENDING',
                  });
                  setTemplateModalVisible(true);
                }}
                style={{
                  backgroundColor: C.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 6,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Plus size={14} color="#FFF" />
                <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>Create Template</Text>
              </TouchableOpacity>
            </View>

            {templates.map((tmpl) => (
              <View
                key={tmpl.id}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: C.border,
                  padding: 14,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: C.primary }}>
                      {tmpl.templateName}
                    </Text>
                    <Text style={{ fontSize: 11, color: C.textSec }}>
                      Event: {tmpl.eventType} | Category: {tmpl.category}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                      <Text style={{ fontSize: 10, color: '#166534', fontWeight: '700' }}>{tmpl.approvalStatus}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingTemplate(tmpl);
                        setTemplateModalVisible(true);
                      }}
                      style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border }}
                    >
                      <Text style={{ fontSize: 11, color: C.textPrimary, fontWeight: '600' }}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={{ fontSize: 12, color: C.textPrimary, backgroundColor: C.surface2, padding: 10, borderRadius: 8, fontFamily: 'monospace' }}>
                  {tmpl.templateContent}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ========================================================
            TAB 4: MARKETING CAMPAIGNS
        ======================================================== */}
        {activeSubTab === 'campaigns' && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: C.textSec }}>
                Marketing Broadcast Campaigns ({campaigns.length})
              </Text>
              <TouchableOpacity
                onPress={() => setCampaignModalVisible(true)}
                style={{
                  backgroundColor: C.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 6,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Plus size={14} color="#FFF" />
                <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>New Campaign</Text>
              </TouchableOpacity>
            </View>

            {campaigns.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <Megaphone size={36} color={C.textMuted} />
                <Text style={{ fontSize: 14, color: C.textSec, marginTop: 8 }}>No campaigns created yet.</Text>
              </View>
            ) : (
              campaigns.map((camp) => (
                <View
                  key={camp.id}
                  style={{
                    backgroundColor: C.surface,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: C.border,
                    padding: 14,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.primary }}>{camp.title}</Text>
                      <Text style={{ fontSize: 11, color: C.textSec }}>
                        Segment: {camp.targetSegment} | Scheduled: {camp.scheduledAt ? new Date(camp.scheduledAt).toLocaleDateString() : 'Immediate'}
                      </Text>
                    </View>

                    {renderStatusBadge(camp.status)}
                  </View>

                  {camp.description ? (
                    <Text style={{ fontSize: 12, color: C.textPrimary }}>{camp.description}</Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={{ fontSize: 12, color: C.textSec }}>
                      Recipients: <Text style={{ fontWeight: '700' }}>{camp.sentCount || 0}</Text> | Delivered: <Text style={{ fontWeight: '700', color: '#166534' }}>{camp.deliveredCount || 0}</Text>
                    </Text>

                    {camp.status !== 'COMPLETED' ? (
                      <TouchableOpacity
                        onPress={() => handleLaunchCampaign(camp.id)}
                        disabled={actionLoading}
                        style={{
                          backgroundColor: C.primaryLight,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>Broadcast Now</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* ========================================================
            TAB 6: TWILIO CONFIGURATION & SETTINGS
        ======================================================== */}
        {activeSubTab === 'settings' && (
          <View style={{ gap: 12 }}>
            <View style={{ backgroundColor: C.surface, padding: 16, borderRadius: 10, borderWidth: 1, borderColor: C.border, gap: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: C.primary }}>
                Twilio WhatsApp Integration Settings
              </Text>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary }}>Active Sender Number</Text>
                <Text style={{ fontSize: 13, color: C.primaryLight, fontWeight: '700', backgroundColor: C.surface2, padding: 8, borderRadius: 6 }}>
                  {twilioStatus?.senderNumber || 'whatsapp:+14155238886'}
                </Text>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary }}>Provider Operating Mode</Text>
                <Text style={{ fontSize: 13, color: C.textPrimary, backgroundColor: C.surface2, padding: 8, borderRadius: 6 }}>
                  {twilioStatus?.mode || 'SANDBOX'}
                </Text>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary }}>Status Callback Webhook URL</Text>
                <Text style={{ fontSize: 12, color: C.textSec, backgroundColor: C.surface2, padding: 8, borderRadius: 6, fontFamily: 'monospace' }}>
                  {twilioStatus?.statusCallbackUrl || 'http://localhost:5050/api/webhooks/twilio/status'}
                </Text>
              </View>

              <View style={{ backgroundColor: '#EBF6EE', padding: 12, borderRadius: 8, gap: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryLight }}>Sandbox Testing Guide</Text>
                <Text style={{ fontSize: 11, color: C.primary }}>
                  To receive WhatsApp Sandbox messages on your phone, send:
                  {"\n"}<Text style={{ fontWeight: '800' }}>join &lt;your-sandbox-keyword&gt;</Text> to <Text style={{ fontWeight: '800' }}>+1 415 523 8886</Text> from your WhatsApp.
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── MODAL: Detail View ── */}
      {selectedRecord && (
        <CommonModal
          visible={detailModalVisible}
          onClose={() => setDetailModalVisible(false)}
          title="Notification Audit Record"
        >
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: C.textSec }}>Recipient:</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary }}>{selectedRecord.recipient}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: C.textSec }}>Event Type:</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.primaryLight }}>{selectedRecord.eventType}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: C.textSec }}>Twilio Message SID:</Text>
              <Text style={{ fontSize: 12, fontFamily: 'monospace', color: C.textPrimary }}>{selectedRecord.providerMessageId || 'N/A'}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: C.textSec }}>Delivery Status:</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.primary }}>{selectedRecord.status}</Text>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary, marginTop: 6 }}>Message Content:</Text>
            <Text style={{ fontSize: 13, backgroundColor: C.surface2, padding: 10, borderRadius: 8, color: C.textPrimary }}>
              {selectedRecord.messageContent}
            </Text>

            {selectedRecord.deliveryLogs && selectedRecord.deliveryLogs.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.textPrimary, marginBottom: 4 }}>Provider Delivery Webhook Logs:</Text>
                {selectedRecord.deliveryLogs.map((log: any, i: number) => (
                  <Text key={log.id || i} style={{ fontSize: 11, color: C.textSec, fontFamily: 'monospace' }}>
                    • [{new Date(log.createdAt).toLocaleTimeString()}] Status: {log.providerStatus}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        </CommonModal>
      )}

      {/* ── MODAL: Create / Edit Template ── */}
      <CommonModal
        visible={templateModalVisible}
        onClose={() => setTemplateModalVisible(false)}
        title={editingTemplate.id ? 'Edit WhatsApp Template' : 'New Approved Template'}
      >
        <View style={{ gap: 10 }}>
          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Template Name</Text>
            <TextInput
              value={editingTemplate.templateName}
              onChangeText={(t) => setEditingTemplate({ ...editingTemplate, templateName: t })}
              placeholder="e.g. order_packed_update"
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13 }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Event Type</Text>
            <TextInput
              value={editingTemplate.eventType}
              onChangeText={(t) => setEditingTemplate({ ...editingTemplate, eventType: t })}
              placeholder="ORDER_CONFIRMED, DELIVERY_DELAYED, etc."
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13 }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>
              Template Content (use {"{{customer_name}}"}, {"{{order_number}}"}, {"{{delivery_time}}"})
            </Text>
            <TextInput
              value={editingTemplate.templateContent}
              onChangeText={(t) => setEditingTemplate({ ...editingTemplate, templateContent: t })}
              multiline
              numberOfLines={5}
              placeholder="Hello {{customer_name}}! ..."
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13, height: 100, textAlignVertical: 'top' }}
            />
          </View>

          <TouchableOpacity
            onPress={handleSaveTemplate}
            disabled={actionLoading}
            style={{ backgroundColor: C.primary, padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 6 }}
          >
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
              {actionLoading ? 'Saving...' : 'Save Template'}
            </Text>
          </TouchableOpacity>
        </View>
      </CommonModal>

      {/* ── MODAL: Create Campaign ── */}
      <CommonModal
        visible={campaignModalVisible}
        onClose={() => setCampaignModalVisible(false)}
        title="Create Marketing Campaign"
      >
        <View style={{ gap: 10 }}>
          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Campaign Offer Title</Text>
            <TextInput
              value={newCampaign.title}
              onChangeText={(t) => setNewCampaign({ ...newCampaign, title: t })}
              placeholder="e.g. 20% Off Organic Desi Ghee & Fresh Vegetables"
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13 }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Description / Note</Text>
            <TextInput
              value={newCampaign.description}
              onChangeText={(t) => setNewCampaign({ ...newCampaign, description: t })}
              placeholder="Weekend harvest promo for loyal customers"
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13 }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Target Segment</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['ALL_OPTED_IN', 'VIP'].map((seg) => (
                <TouchableOpacity
                  key={seg}
                  onPress={() => setNewCampaign({ ...newCampaign, targetSegment: seg })}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 6,
                    backgroundColor: newCampaign.targetSegment === seg ? C.primaryLight : C.surface2,
                  }}
                >
                  <Text style={{ color: newCampaign.targetSegment === seg ? '#FFF' : C.textSec, fontSize: 12, fontWeight: '600' }}>
                    {seg}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>
              * Strictly sends only to customers with verified marketing consent.
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleCreateCampaign}
            disabled={actionLoading}
            style={{ backgroundColor: C.primary, padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 6 }}
          >
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
              {actionLoading ? 'Creating...' : 'Create Campaign'}
            </Text>
          </TouchableOpacity>
        </View>
      </CommonModal>

      {/* ── MODAL: Test WhatsApp Message ── */}
      <CommonModal
        visible={testMessageModalVisible}
        onClose={() => setTestMessageModalVisible(false)}
        title="Send Test WhatsApp Message"
      >
        <View style={{ gap: 10 }}>
          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Recipient Phone Number</Text>
            <TextInput
              value={testForm.phoneNumber}
              onChangeText={(t) => setTestForm({ ...testForm, phoneNumber: t })}
              placeholder="e.g. +91 9876543210"
              keyboardType="phone-pad"
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13 }}
            />
          </View>

          <View>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.textPrimary, marginBottom: 4 }}>Test Message Body</Text>
            <TextInput
              value={testForm.message}
              onChangeText={(t) => setTestForm({ ...testForm, message: t })}
              multiline
              numberOfLines={4}
              style={{ borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 8, fontSize: 13, height: 80, textAlignVertical: 'top' }}
            />
          </View>

          <TouchableOpacity
            onPress={handleSendTestMessage}
            disabled={actionLoading}
            style={{ backgroundColor: C.primaryLight, padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 6 }}
          >
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
              {actionLoading ? 'Sending...' : 'Send WhatsApp Test'}
            </Text>
          </TouchableOpacity>
        </View>
      </CommonModal>
    </View>
  );
};
