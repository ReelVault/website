/**
 * Resource clients are class instances. Copying one with object spread drops its
 * prototype, so a partial mock must clone the instance and its prototype before
 * replacing just the method under test.
 */
export function withOverrides<T extends object, O extends object>(instance: T, overrides: O): T & O {
	const clone = Object.create(Reflect.getPrototypeOf(instance)) as T & O;

	return Object.assign(clone, instance, overrides);
}
