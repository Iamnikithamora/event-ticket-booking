import { loginUser } from "../controllers/loginController"
import { Router } from "express";
import { registerUser } from "../controllers/authController";
const router = Router();
router.post("/register", registerUser);
router.post("/login", loginUser);
export default router;