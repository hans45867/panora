"use client"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { MenuIcon } from "lucide-react"
import { useState } from "react"
import Link from "next/link"
import { useTheme } from 'next-themes';
import {User,LogOut} from 'lucide-react';
import { useRouter } from "next/navigation";
import Cookies from 'js-cookie';
import useProjectStore from "@/state/projectStore";
import { useQueryClient } from '@tanstack/react-query';
import useProfileStore from "@/state/profileStore";


export function SmallNav({ 
  onLinkClick 
} : {
  onLinkClick: (name: string) => void
}) {
  const [selectedItem, setSelectedItem] = useState<string>("dashboard");
  const router = useRouter();
  const { profile, setProfile } = useProfileStore();
  const { setIdProject } = useProjectStore();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const { theme } = useTheme()
  const navItemClassName = (itemName: string) =>
    `text-sm border-b font-medium w-full text-left mx-0 py-2 dark:hover:bg-zinc-900 hover:bg-zinc-200 cursor-pointer ${
    selectedItem === itemName ? "dark:bg-zinc-800 bg-zinc-200" : "text-muted-foreground"
  } transition-colors`;

  function click(name: string) {
    setSelectedItem(name);
    onLinkClick(name);
    setOpen(false);
  }

  const onLogout = () => {
    router.push('/b2c/login')
    Cookies.remove("access_token")
    setProfile(null)
    setIdProject("")
    queryClient.clear()
  }

  return (
    <div className="flex flex-row mx-0 px-0">
      <Sheet key={"left"} open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className=" ml-4 mt-4">
          <Button variant="outline" onClick={()=> setOpen(true)}><MenuIcon className="h-6 w-6" /></Button>
        </SheetTrigger>
        <SheetContent side={"left"} className="p-0  w-[200px]">
          <SheetHeader className="flex items-center">
            <SheetTitle className="mx-4 my-4">
              <Link href="/" className="flex flex-row" onClick={() => setOpen(false)}>
                {theme == "light" ? <img src="/logo-scoutm8.svg" alt="Scoutm8" className='w-32' /> : <img src="/logo-scoutm8-white.svg" alt="Scoutm8" className='w-32' />}
              
              </Link>
            </SheetTitle>
          </SheetHeader>
          <nav
              className={`flex flex-col items-start mt-6`}
            >
            <a
                className={navItemClassName('connections')}
                onClick={() => click('connections')}
              >
              <p className="mx-4">Connections</p>
            </a>
            <a
                className={navItemClassName('events')}
                onClick={() => click('events')}
              >
              <p className="mx-4">Events</p>

            </a>
            <a
                className={navItemClassName('configuration')}
                onClick={() => click('configuration')}
              >
              <p className="mx-4">Configuration</p>
            </a>
            <a
                className={navItemClassName('api-keys')}
                onClick={() => click('api-keys')}
              >
              <p className="mx-4">API Keys</p>
            </a>
            <a
                className={`${navItemClassName('b2c/profile')} flex gap-2 px-4`}
                onClick={() => click('b2c/profile')}
              >
              <User className="h-4 w-4" />
              <p className="">Profile</p>
            </a>
            <a
                className={`${navItemClassName('log-out')} px-4 flex gap-2`}
                onClick={() => onLogout()}
              >
              <LogOut className="h-4 w-4" />
              <p className="">Log Out</p>
            </a>
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  )
}
