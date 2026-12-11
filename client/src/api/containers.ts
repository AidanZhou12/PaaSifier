import { request } from './users'

const API_URL = import.meta.env.VITE_API_URL

export interface ContainerCreate {
    name: string;
    image: string;
}

export interface ContainerResponse {
    id: number;
    user_id: number;
    attributes: string;
}