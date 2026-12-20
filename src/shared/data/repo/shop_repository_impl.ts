import type { Shop } from "../../domain/shop";
import type { Action } from "../shop_commands";
import { store as storage } from "../shop_storage";
import { err, ok, type Result } from "../../../core/result/result";
import type { Failure } from "../../../core/result/failure";
import { toFailure } from "../../../core/result/error_handler";
import type { ShopRepository } from "./shop_repository";

export class ShopRepositoryImpl implements ShopRepository {
  read(): Result<Shop, Failure> {
    try {
      return ok(storage.snapshot());
    } catch (error) {
      return err(toFailure(error));
    }
  }

  dispatch(action: Action | "reset"): Result<Shop, Failure> {
    try {
      storage.send(action, storage.snapshot());
      return ok(storage.snapshot());
    } catch (error) {
      return err(toFailure(error));
    }
  }

  subscribe(listener: () => void) {
    return storage.subscribe(listener);
  }

  warning() {
    return storage.warning();
  }
}
