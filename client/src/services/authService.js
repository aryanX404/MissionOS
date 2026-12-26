const BASE_URL = `${import.meta.env.VITE_API_URL}/auth`;
import { STORAGE_KEYS } from "../utils/storage";



export const signup = async (userData) => {
    const response = await fetch(`${BASE_URL}/signup`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(userData),
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message);
    }
    return data;
};

export const login = async (userData) => {

    const response = await fetch(`${BASE_URL}/login`,{
        method:"POST",
        headers:{
            "Content-Type":"application/json"
        },
        body:JSON.stringify(userData)
    });

    const data = await response.json();
    if(!response.ok){
        throw new Error(data.message);
    }
    return data;
}

// `setup` = { name, focusAreas } collected by the setup wizard.
export const completeSetup = async (setup = {}) => {

    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

    const response = await fetch(
        `${BASE_URL}/complete-setup`,
        {

            method:"PATCH",

            headers:{

                "Content-Type":"application/json",

                Authorization:`Bearer ${token}`

            },

            body:JSON.stringify(setup)

        }
    );

    const data = await response.json();

    if(!response.ok){

        throw new Error(data.message);

    }

    return data;

}

const postJSON = async (path, body) => {
    const response = await fetch(`${BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Something went wrong. Please try again.");
    return data;
};

// { googleClientId } or null when Google sign-in isn't set up on the server.
export const getAuthConfig = async () => {
    const response = await fetch(`${BASE_URL}/config`);
    if (!response.ok) return { googleClientId: null };
    return response.json();
};

// credential: the ID token from Google's button -> { token, user, isNew }
export const googleLogin = (credential) => postJSON("/google", { credential });
