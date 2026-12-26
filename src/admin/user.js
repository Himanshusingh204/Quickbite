/** The signed-in staff member, for screens that show a control only to some roles. */
import { createContext, useContext } from "react";

export const UserContext = createContext(null);
export const useUser = () => ({ user: useContext(UserContext) });
