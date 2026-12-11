package com.elderdrivers.edxp.agent.reflect;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;

import de.robv.android.xposed.XposedHelpers;

/**
 * 只读反射:按字符串类名查类、列方法/构造。不安装任何 hook。
 * 用目标进程首个加载包的 {@link ClassLoader} 作为默认解析上下文。
 */
public final class ReflectionOps {

    private final ClassLoader classLoader;

    public ReflectionOps(ClassLoader classLoader) {
        this.classLoader = classLoader;
    }

    public JSONObject findClass(String className) throws Exception {
        JSONObject o = new JSONObject();
        Class<?> c = XposedHelpers.findClassIfExists(className, classLoader);
        o.put("found", c != null);
        if (c != null) {
            o.put("className", c.getName());
            Class<?> sup = c.getSuperclass();
            o.put("superclass", sup != null ? sup.getName() : JSONObject.NULL);
            o.put("isInterface", c.isInterface());
            JSONArray ifaces = new JSONArray();
            for (Class<?> i : c.getInterfaces()) {
                ifaces.put(i.getName());
            }
            o.put("interfaces", ifaces);
        }
        return o;
    }

    public JSONObject listMethods(String className, boolean declaredOnly) throws Exception {
        Class<?> c = XposedHelpers.findClass(className, classLoader);
        JSONObject o = new JSONObject();
        o.put("className", c.getName());

        Method[] methods = declaredOnly ? c.getDeclaredMethods() : c.getMethods();
        JSONArray marr = new JSONArray();
        for (Method m : methods) {
            JSONObject mo = new JSONObject();
            mo.put("name", m.getName());
            mo.put("paramTypes", typeNames(m.getParameterTypes()));
            mo.put("returnType", typeName(m.getReturnType()));
            mo.put("modifiers", modifiers(m.getModifiers()));
            marr.put(mo);
        }
        o.put("methods", marr);

        Constructor<?>[] ctors = declaredOnly ? c.getDeclaredConstructors() : c.getConstructors();
        JSONArray carr = new JSONArray();
        for (Constructor<?> ct : ctors) {
            JSONObject co = new JSONObject();
            co.put("paramTypes", typeNames(ct.getParameterTypes()));
            co.put("modifiers", modifiers(ct.getModifiers()));
            carr.put(co);
        }
        o.put("constructors", carr);
        return o;
    }

    private static JSONArray typeNames(Class<?>[] types) {
        JSONArray arr = new JSONArray();
        for (Class<?> t : types) {
            arr.put(typeName(t));
        }
        return arr;
    }

    private static String typeName(Class<?> t) {
        return t.getCanonicalName() != null ? t.getCanonicalName() : t.getName();
    }

    private static JSONArray modifiers(int mod) {
        JSONArray arr = new JSONArray();
        String s = Modifier.toString(mod);
        if (!s.isEmpty()) {
            for (String part : s.split(" ")) {
                arr.put(part);
            }
        }
        return arr;
    }
}
