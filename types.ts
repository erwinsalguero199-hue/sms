
export interface Message {
  id: string;
  text: string;
  sender: 'me' | 'them';
  timestamp: string;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
  status: 'online' | 'offline';
}

export type UserRole = 'admin' | 'standard';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  assignedNumbers: string[];
}

export interface ActiveCall {
  contactName: string;
  contactPhone: string;
  fromPhone: string;
  startTime: number;
}

export enum NavItem {
  PHONE = 'PHONE',
  MESSAGE = 'MESSAGE',
  VIDEO = 'VIDEO',
  CONTACTS = 'CONTACTS',
  SETTINGS = 'SETTINGS',
  NEW_TEXT = 'NEW_TEXT',
  ADMIN_PORTAL = 'ADMIN_PORTAL',
}
