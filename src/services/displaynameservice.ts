import { APIResponse, User } from "@/types/api";

const API_URL = "https://jsonplaceholder.typicode.com/users";

export async function fetchUsers(): Promise<APIResponse<User[]>> {
  try {
    const response = await fetch(API_URL);
    const users: User[] = await response.json();
    const apiResponse: APIResponse<User[]> = {
      data: users,
      status: response.status,
      message: response.statusText,
    };
    return apiResponse;
  } catch (error) {
    const apiResponse: APIResponse<User[]> = {
      data: [],
      status: 500,
      message: "Failed to fetch users",
    };
    return apiResponse;
  }
}
