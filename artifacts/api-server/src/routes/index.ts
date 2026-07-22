import { Router, type IRouter } from "express";
import healthRouter from "./health";
import hashRouter from "./hash";

const router: IRouter = Router();

router.use(healthRouter);
router.use(hashRouter);

export default router;
