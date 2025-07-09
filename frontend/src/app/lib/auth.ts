import axios from "axios"

export async function refreshToken(): Promise<string> {
  const refreshToken = localStorage.getItem("refreshToken")
  if (!refreshToken) throw new Error("Missing refresh token")

  const res = await axios.post("https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/auth/refresh", {
    refreshToken,
  })

  const data = res.data
  localStorage.setItem("token", data.token)
  return data.token
}
