const { UserService } = require('../services/user.service');
const { sendSuccess } = require('../lib/response');

/**
 * Factory tạo UserController với dependency injection cho UserService.
 */
function createUserController(userService = new UserService()) {
  const updateOwnProfile = async (req, res, next) => {
    try {
      const user = await userService.updateOwnProfile(req.user.sub, req.body);
      return sendSuccess(res, { user });
    } catch (error) {
      return next(error);
    }
  };

  const listUsers = async (req, res, next) => {
    try {
      const { items, meta } = await userService.listUsers(req.query);
      return sendSuccess(res, items, 200, meta);
    } catch (error) {
      return next(error);
    }
  };

  const createUser = async (req, res, next) => {
    try {
      const user = await userService.createUser(req.user.sub, req.body);
      return sendSuccess(res, { user }, 201);
    } catch (error) {
      return next(error);
    }
  };

  const updateUserRole = async (req, res, next) => {
    try {
      const user = await userService.updateUserRole(req.user.sub, req.params.id, req.body.role);
      return sendSuccess(res, { user });
    } catch (error) {
      return next(error);
    }
  };

  const updateUserStatus = async (req, res, next) => {
    try {
      const user = await userService.updateUserStatus(req.user.sub, req.params.id, req.body.status);
      return sendSuccess(res, { user });
    } catch (error) {
      return next(error);
    }
  };

  return {
    updateOwnProfile,
    listUsers,
    createUser,
    updateUserRole,
    updateUserStatus,
  };
}

const defaultController = createUserController();

module.exports = {
  createUserController,
  ...defaultController,
};
