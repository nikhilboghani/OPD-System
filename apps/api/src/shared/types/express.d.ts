declare global {
  namespace Express {
    interface Request {
      requestId: string;
      authUser?: import('@/modules/users/user.model').UserDocument;
    }
  }
}

export {};
