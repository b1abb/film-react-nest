export class ListDto<T> {
  readonly total: number;

  constructor(readonly items: T[]) {
    this.total = items.length;
  }
}
