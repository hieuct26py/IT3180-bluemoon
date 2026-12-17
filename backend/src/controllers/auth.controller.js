const { AuthService } = require('../services/auth.service');
const { REFRESH_TOKEN_COOKIE, setAuthCookies, clearAuthCookies } = require('../lib/token');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo AuthController với dependency injection cho AuthService.
 */
function createAuthController(authService = new AuthService()) {
  const login = async (req, res, next) => {
    try {
      const { user, accessToken, refreshToken } = await authService.login(req.body);
      setAuthCookies(res, { accessToken, refreshToken });
      return sendSuccess(res, { user });
    } catch (error) {
      return next(error);
    }
  };

  const logout = async (req, res, next) => {
    try {
      const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
      const result = await authService.logout(rawRefreshToken);
      clearAuthCookies(res);
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  };

  const refresh = async (req, res, next) => {
    try {
      const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
      const { user, accessToken, refreshToken } = await authService.refresh(rawRefreshToken);
      setAuthCookies(res, { accessToken, refreshToken });
      return sendSuccess(res, { user });
    } catch (error) {
      if (error?.statusCode === 401 || error?.statusCode === 403) {
        clearAuthCookies(res);
      }
      return next(error);
    }
  };

  const me = async (req, res, next) => {
    try {
      const user = await authService.getCurrentUser(req.user.sub);
      return sendSuccess(res, { user });
    } catch (error) {
      return next(error);
    }
  };

  const changePassword = async (req, res, next) => {
    try {
      const result = await authService.changePassword(req.user.sub, req.body);
      clearAuthCookies(res);
      return sendSuccess(res, result);
    } catch (error) {
      return next(error);
    }
  };

  return { login, logout, refresh, me, changePassword };
}

const defaultController = createAuthController();

module.exports = {
  createAuthController,
  ...defaultController,
};
