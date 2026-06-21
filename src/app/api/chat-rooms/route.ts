import prisma, {Prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {auth} from "@/auth";
import assistantModeSeed from "../../../../prisma/data/assistant-mode.json";
import llmProviderSeed from "../../../../prisma/data/llm-provider.json";

export interface ChatRoom extends Prisma.ChatRoomGetPayload<{
    select: {
        id: true,
        name: true,
        assistantMode: { select: { id: true, name: true, description: true, systemPrompt: true } },
        llmProviderId: true,
        llmProviderModelId: true,
        createdAt: true,
        lastActivityAt: true,
    }
}> {
    id: string
}

export interface ChatRoomListResponse {
    chatRooms: ChatRoom[]
}

export interface ChatRoomCreateResponse extends ChatRoom {
    id: string
}

type SessionUser = {
    id: string;
};

async function ensureChatDefaults(tx: Prisma.TransactionClient, user: SessionUser) {
    await tx.user.upsert({
        where: {id: user.id},
        update: {},
        create: {
            id: user.id,
            username: user.id,
            password: "external-auth-session",
            hasOnboarded: true,
        },
    });

    let assistantMode = await tx.assistantMode.findFirst({
        where: {authorId: user.id},
        orderBy: {createdAt: "asc"},
    });
    if (!assistantMode) {
        assistantMode = await tx.assistantMode.create({
            data: {
                ...assistantModeSeed[0],
                authorId: user.id,
                visibility: "PRIVATE",
            },
        });
    }

    let llmProvider = await tx.lLMProvider.findFirst({
        where: {authorId: user.id},
        orderBy: {order: "asc"},
    });
    if (!llmProvider) {
        await tx.lLMProvider.createMany({
            data: llmProviderSeed.map(provider => ({
                ...provider,
                authorId: user.id,
            })),
        });
        llmProvider = await tx.lLMProvider.findFirstOrThrow({
            where: {authorId: user.id},
            orderBy: {order: "asc"},
        });
    }

    return {assistantMode, llmProvider};
}

export async function GET() {
    const session = await auth()
    if (!session || !session.user) {
        return NextResponse.json({error: 'Unauthorized'}, {status: 401})
    }

    const chatRooms = await prisma.chatRoom.findMany({
        select: {
            id: true,
            name: true,
            llmProviderId: true,
            llmProviderModelId: true,
            assistantMode: {
                select: {
                    id: true,
                    name: true,
                    description: true,
                    systemPrompt: true
                }
            },
            createdAt: true,
            lastActivityAt: true,
        },
        where: {authorId: session.user.id},
        orderBy: {lastActivityAt: 'desc'},
    })
    return NextResponse.json<ChatRoomListResponse>({
        chatRooms
    })
}

export async function POST() {
    const session = await auth()
    const user = session?.user
    if (!session || !user?.id) {
        return NextResponse.json({error: 'Unauthorized'}, {status: 401})
    }
    const sessionUser: SessionUser = {id: user.id};

    const {id} = await prisma.$transaction(async (prisma) => {
        const defaults = await ensureChatDefaults(prisma, sessionUser);

        // Get the last used chat room to get its assistant mode
        const lastChatRoom = await prisma.chatRoom.findFirst({
            where: {authorId: sessionUser.id},
            orderBy: {updatedAt: 'desc'},
            select: {assistantModeId: true}
        });

        // If we have a last chat room, use its assistant mode, otherwise find the first one
        const assistantModeId = lastChatRoom?.assistantModeId || defaults.assistantMode.id;

        return prisma.chatRoom.create({
            data: {
                authorId: sessionUser.id,
                name: 'New Chat',
                assistantModeId: assistantModeId,
                llmProviderId: defaults.llmProvider.id,
            },
        });
    });

    const chatRoom = await prisma.chatRoom.findUniqueOrThrow({
        where: {id: id},
        select: {
            id: true,
            name: true,
            llmProviderId: true,
            llmProviderModelId: true,
            assistantMode: {
                select: {
                    id: true,
                    name: true,
                    description: true,
                    systemPrompt: true
                }
            },
            createdAt: true,
            lastActivityAt: true
        }
    })
    return NextResponse.json<ChatRoomCreateResponse>(chatRoom);
}
