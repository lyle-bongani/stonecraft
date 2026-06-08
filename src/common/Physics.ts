// src/common/Physics.ts

import { AABB, Vector3 } from "./Math";
import { BLOCK_PROPERTIES, BlockType } from "./Blocks";

/**
 * Interface representing a collidable block with its AABB
 */
export interface CollidableBox {
    aabb: AABB;
    blockType: BlockType;
}

/**
 * Retrieves all solid block bounding boxes that intersect with an expanded search area
 */
export function getNearbySolidBlocks(
    searchAABB: AABB,
    getBlock: (x: number, y: number, z: number) => BlockType
): CollidableBox[] {
    const boxes: CollidableBox[] = [];

    const minX = Math.floor(searchAABB.min.x);
    const maxX = Math.ceil(searchAABB.max.x);
    const minY = Math.floor(searchAABB.min.y);
    const maxY = Math.ceil(searchAABB.max.y);
    const minZ = Math.floor(searchAABB.min.z);
    const maxZ = Math.ceil(searchAABB.max.z);

    for (let x = minX; x < maxX; x++) {
        for (let y = minY; y < maxY; y++) {
            for (let z = minZ; z < maxZ; z++) {
                const blockType = getBlock(x, y, z);
                const props = BLOCK_PROPERTIES[blockType];

                if (props && props.isSolid) {
                    // For crops or non-collidable solid structures, we skip, but BLOCK_PROPERTIES manages isSolid.
                    const blockAABB = new AABB(
                        new Vector3(x, y, z),
                        new Vector3(x + 1, y + 1, z + 1)
                    );
                    boxes.push({ aabb: blockAABB, blockType });
                }
            }
        }
    }

    return boxes;
}

/**
 * Resolves movement collisions for an entity.
 * Clips velocity along X, Y, and Z axes to prevent intersecting solid blocks.
 */
export function moveEntity(
    position: Vector3,
    velocity: Vector3,
    entitySize: Vector3, // (width, height, depth)
    getBlock: (x: number, y: number, z: number) => BlockType
): {
    newPosition: Vector3;
    newVelocity: Vector3;
    onGround: boolean;
    collidedX: boolean;
    collidedZ: boolean;
} {
    // Current entity bounding box
    const halfW = entitySize.x / 2;
    const halfD = entitySize.z / 2;

    const entityAABB = new AABB(
        new Vector3(position.x - halfW, position.y, position.z - halfD),
        new Vector3(position.x + halfW, position.y + entitySize.y, position.z + halfD)
    );

    // Expand bounding box to find all potential colliders along velocity path
    const expandedAABB = entityAABB.expand(velocity.x, velocity.y, velocity.z);
    const colliders = getNearbySolidBlocks(expandedAABB, getBlock);

    let originalX = velocity.x;
    let originalY = velocity.y;
    let originalZ = velocity.z;

    // 1. Clip Y axis collision first to check if landing or hitting ceiling
    for (const box of colliders) {
        velocity.y = entityAABB.clipYCollide(box.aabb, velocity.y);
    }
    entityAABB.move(0, velocity.y, 0);

    // 2. Clip X axis
    for (const box of colliders) {
        velocity.x = entityAABB.clipXCollide(box.aabb, velocity.x);
    }
    entityAABB.move(velocity.x, 0, 0);

    // 3. Clip Z axis
    for (const box of colliders) {
        velocity.z = entityAABB.clipZCollide(box.aabb, velocity.z);
    }
    entityAABB.move(0, 0, velocity.z);

    // Determine collision flags
    const onGround = originalY < 0 && velocity.y !== originalY;
    const collidedX = originalX !== velocity.x;
    const collidedZ = originalZ !== velocity.z;

    // Clean resolved position (center of base X, base Y, center of base Z)
    const newPosition = new Vector3(
        entityAABB.min.x + halfW,
        entityAABB.min.y,
        entityAABB.min.z + halfD
    );

    const newVelocity = new Vector3(
        collidedX ? 0 : velocity.x,
        originalY !== velocity.y ? 0 : velocity.y,
        collidedZ ? 0 : velocity.z
    );

    return {
        newPosition,
        newVelocity,
        onGround,
        collidedX,
        collidedZ
    };
}
