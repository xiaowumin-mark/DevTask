import { request } from './client'

export interface TagsResponse {
  tags: string[]
}

export interface AssigneesResponse {
  assignees: string[]
}

export function getTags(): Promise<TagsResponse> {
  return request('/api/tags')
}

export function getAssignees(): Promise<AssigneesResponse> {
  return request('/api/assignees')
}
