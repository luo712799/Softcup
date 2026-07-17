/**
 * Shared resource type definitions
 * Eliminates duplicated typeOptions/typeColors across Dashboard, Resources, ResourceDetail
 */

import React from 'react';
import {
  FileTextOutlined,
  CodeOutlined,
  QuestionCircleOutlined,
  NodeIndexOutlined,
  BookOutlined,
  RiseOutlined,
} from '@ant-design/icons';

export interface ResourceTypeInfo {
  value: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  gradient: string;
}

export const RESOURCE_TYPES: ResourceTypeInfo[] = [
  {
    value: 'doc',
    label: '课程文档',
    icon: <FileTextOutlined />,
    color: '#1890ff',
    gradient: 'linear-gradient(135deg, #1890ff, #40a9ff)',
  },
  {
    value: 'quiz',
    label: '练习题',
    icon: <QuestionCircleOutlined />,
    color: '#faad14',
    gradient: 'linear-gradient(135deg, #faad14, #ffc53d)',
  },
  {
    value: 'code',
    label: '代码案例',
    icon: <CodeOutlined />,
    color: '#52c41a',
    gradient: 'linear-gradient(135deg, #52c41a, #73d13d)',
  },
  {
    value: 'mindmap',
    label: '思维导图',
    icon: <BookOutlined />,
    color: '#722ed1',
    gradient: 'linear-gradient(135deg, #722ed1, #9254de)',
  },
  {
    value: 'video',
    label: '教学视频',
    icon: <RiseOutlined />,
    color: '#f5222d',
    gradient: 'linear-gradient(135deg, #f5222d, #ff4d4f)',
  },
  {
    value: 'knowledge_graph',
    label: '知识图谱',
    icon: <NodeIndexOutlined />,
    color: '#eb2f96',
    gradient: 'linear-gradient(135deg, #eb2f96, #f759ab)',
  },
];

/** Lookup a resource type by value, with fallback to doc */
export function getResourceTypeInfo(type: string): ResourceTypeInfo {
  return (
    RESOURCE_TYPES.find((t) => t.value === type) || {
      value: type,
      label: type || '未知',
      icon: <BookOutlined />,
      color: '#6c5ce7',
      gradient: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    }
  );
}

/** Difficulty options used across Resources page */
export const DIFFICULTY_OPTIONS = [
  { value: 'beginner', label: '初级' },
  { value: 'intermediate', label: '中级' },
  { value: 'advanced', label: '高级' },
];
